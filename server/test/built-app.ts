/*
Starts the compiled server (dist/src/main.js) as its own Node process, the way
Render runs it, against a temporary folder with a fresh SQLite database and
empty file storage. Used by smoke tests that must run outside the test runner:
some bugs only show in a plain Node process, not inside Vitest.

Needs a current build: run `npx nest build` first (CI builds before testing).
*/

import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';
import { PrismaClient } from '@prisma/client';
import { ChildProcess, spawn } from 'child_process';
import { randomBytes } from 'crypto';
import * as fs from 'fs';
import * as net from 'net';
import * as os from 'os';
import * as path from 'path';
import { applyMigrations } from './e2e-app';

const SERVER_ROOT = path.resolve(__dirname, '..');
const MAIN_JS = path.join(SERVER_ROOT, 'dist', 'src', 'main.js');

export interface BuiltApp {
  /** Base URL of the running server, for example http://127.0.0.1:51234 */
  url: string;
  /** Direct access to the server's database, for seeding and checks. */
  prisma: PrismaClient;
  /** Everything the server has printed so far. */
  output(): string;
  stop(): Promise<void>;
}

/** Fails early with a clear message if dist/ is missing or older than src/. */
function assertBuildIsCurrent(): void {
  if (!fs.existsSync(MAIN_JS)) {
    throw new Error('No build found: run `npx nest build` before this test.');
  }
  const builtAt = fs.statSync(MAIN_JS).mtimeMs;
  const newestSource = (dir: string): number =>
    fs.readdirSync(dir, { withFileTypes: true }).reduce((newest, entry) => {
      const full = path.join(dir, entry.name);
      const time = entry.isDirectory()
        ? newestSource(full)
        : fs.statSync(full).mtimeMs;
      return Math.max(newest, time);
    }, 0);
  if (newestSource(path.join(SERVER_ROOT, 'src')) > builtAt) {
    throw new Error(
      'The build is older than src/: run `npx nest build` before this test.',
    );
  }
}

/** Asks the operating system for a free port. */
function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const { port } = probe.address() as net.AddressInfo;
      probe.close(() => resolve(port));
    });
  });
}

/** Polls until the server answers HTTP, or fails with its output. */
async function waitUntilListening(
  url: string,
  child: ChildProcess,
  output: () => string,
): Promise<void> {
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) {
      throw new Error(`The server exited during start-up:\n${output()}`);
    }
    try {
      await fetch(`${url}/auth/me`);
      return;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
  }
  throw new Error(`The server did not start within 30 s:\n${output()}`);
}

/** `nodeEnv` defaults to test; production turns on the production-only setup in main.ts. */
export async function startBuiltApp(
  options: { nodeEnv?: 'test' | 'production' } = {},
): Promise<BuiltApp> {
  assertBuildIsCurrent();

  // 1. A temporary folder holding the database and file storage. The server
  //    runs with this folder as its working directory, so it never sees the
  //    developer's .env.
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vault-built-'));
  const dbFile = path.join(tmpDir, 'app.db');
  applyMigrations(dbFile);

  // 2. Only test settings: no SMTP, so no email can be sent.
  const port = await freePort();
  const env: NodeJS.ProcessEnv = {
    PATH: process.env.PATH,
    SYSTEMROOT: process.env.SYSTEMROOT, // needed by Node on Windows
    NODE_ENV: options.nodeEnv ?? 'test',
    PORT: String(port),
    DATABASE_URL: `file:${dbFile}`,
    STORAGE_ROOT: path.join(tmpDir, 'storage'),
    FRONTEND_URL: 'http://localhost:5173',
    JWT_ACCESS_SECRET: randomBytes(48).toString('hex'),
    JWT_REFRESH_SECRET: randomBytes(48).toString('hex'),
  };

  // 3. Start the compiled server exactly as `npm run start:prod` does.
  let log = '';
  const child = spawn(process.execPath, [MAIN_JS], { cwd: tmpDir, env });
  child.stdout.on('data', (chunk: Buffer) => (log += chunk.toString()));
  child.stderr.on('data', (chunk: Buffer) => (log += chunk.toString()));
  const output = () => log;

  const prisma = new PrismaClient({
    adapter: new PrismaBetterSqlite3({ url: `file:${dbFile}` }),
  });

  const stop = async () => {
    if (child.exitCode === null) {
      const exited = new Promise((resolve) => child.once('exit', resolve));
      child.kill();
      await exited;
    }
    await prisma.$disconnect();
    fs.rmSync(tmpDir, {
      recursive: true,
      force: true,
      maxRetries: 5, // Windows can hold a file for a moment after closing
      retryDelay: 200,
    });
  };

  const url = `http://127.0.0.1:${port}`;
  try {
    await waitUntilListening(url, child, output);
  } catch (error) {
    await stop().catch(() => undefined);
    throw error;
  }
  return { url, prisma, output, stop };
}
