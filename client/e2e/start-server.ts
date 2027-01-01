/*
Starts the built app for the Playwright tests, the way Render runs it
(production mode: the server serves the client, and the API is under /api),
against a temporary folder holding a fresh SQLite database and empty file
storage. It creates the accounts in accounts.ts, then runs the server until
Playwright stops it.

The folder is emptied at the start of every run. It is also removed when the
server stops, except on Windows, where Playwright ends this script at once.

The server runs with the temporary folder as its working directory and only
the settings below, so it never reads server/.env. There are no SMTP
settings, so it logs emails instead of sending them.

Needs a build: run `npm run build` in the repo root first.
*/

import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import * as fs from 'node:fs';
import { createRequire } from 'node:module';
import * as os from 'node:os';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ADMIN, NEW_USER, PROJECT_NAME } from './accounts.ts';

const SERVER_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  '..',
  'server',
);
const MAIN_JS = path.join(SERVER_DIR, 'dist', 'src', 'main.js');
const MIGRATIONS_DIR = path.join(SERVER_DIR, 'prisma', 'migrations');
const PORT = process.env.PORT ?? '4173';

if (!fs.existsSync(MAIN_JS)) {
  throw new Error('No server build: run `npm run build` in the repo root.');
}

// The database packages and argon2 come from the server's own dependencies.
const fromServer = createRequire(path.join(SERVER_DIR, 'package.json'));
const Database = fromServer('better-sqlite3');
const argon2 = fromServer('argon2');
const { PrismaClient } = fromServer('@prisma/client');
const { PrismaBetterSqlite3 } = fromServer('@prisma/adapter-better-sqlite3');

const tmpDir = path.join(os.tmpdir(), 'vault-browser-tests');
fs.rmSync(tmpDir, { recursive: true, force: true });
fs.mkdirSync(tmpDir);
const dbFile = path.join(tmpDir, 'app.db');

// 1. Build the database from the migrations, as `prisma migrate deploy` does.
const db = new Database(dbFile);
for (const name of fs.readdirSync(MIGRATIONS_DIR).sort()) {
  const sqlFile = path.join(MIGRATIONS_DIR, name, 'migration.sql');
  if (fs.existsSync(sqlFile)) db.exec(fs.readFileSync(sqlFile, 'utf8'));
}
db.close();

// 2. Create the test accounts and a project to upload into.
const prisma = new PrismaClient({
  adapter: new PrismaBetterSqlite3({ url: `file:${dbFile}` }),
});
const verified = { accountStatus: 'ACTIVE', emailVerifiedAt: new Date() };
await prisma.user.create({
  data: {
    email: ADMIN.email,
    fullName: 'Admin',
    passwordHash: await argon2.hash(ADMIN.password),
    role: 'ADMIN',
    ...verified,
  },
});
await prisma.user.create({
  data: {
    email: NEW_USER.email,
    fullName: 'New User',
    passwordHash: await argon2.hash(NEW_USER.password),
    mustChangePassword: true,
    ...verified,
  },
});
await prisma.project.create({ data: { name: PROJECT_NAME } });
await prisma.$disconnect();

// 3. Start the compiled server exactly as `npm run start:prod` does.
const server = spawn(process.execPath, [MAIN_JS], {
  cwd: tmpDir,
  stdio: 'inherit',
  env: {
    PATH: process.env.PATH,
    SYSTEMROOT: process.env.SYSTEMROOT, // needed by Node on Windows
    NODE_ENV: 'production',
    PORT,
    DATABASE_URL: `file:${dbFile}`,
    STORAGE_ROOT: path.join(tmpDir, 'storage'),
    FRONTEND_URL: `http://localhost:${PORT}`,
    JWT_ACCESS_SECRET: randomBytes(48).toString('hex'),
    JWT_REFRESH_SECRET: randomBytes(48).toString('hex'),
  },
});

const stop = () => server.kill();
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
server.on('exit', (code) => {
  fs.rmSync(tmpDir, {
    recursive: true,
    force: true,
    maxRetries: 5, // Windows can hold a file for a moment after closing
    retryDelay: 200,
  });
  process.exit(code ?? 0);
});
