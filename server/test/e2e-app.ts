/*
Starts the real Nest app for end-to-end tests: a temporary working folder
holding a SQLite database built from the real migrations and empty file
storage. Emails are captured instead of sent. Nothing outside the temporary
folder is read or written.
*/

import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import Database from 'better-sqlite3';
import cookieParser from 'cookie-parser';
import { randomBytes } from 'crypto';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import type { Response } from 'supertest';
import type { PrismaService as PrismaServiceType } from '../src/prisma/prisma.service';

const MIGRATIONS_DIR = path.resolve(__dirname, '..', 'prisma', 'migrations');

// better-sqlite3 ships without type definitions, so describe the two methods used here.
interface SqliteDatabase {
  exec(sql: string): void;
  close(): void;
}
const SqliteDb = Database as unknown as new (file: string) => SqliteDatabase;

export interface CapturedEmail {
  type: 'verification' | 'admin-approval';
  to: string[];
}

export interface TestApp {
  app: INestApplication;
  prisma: PrismaServiceType;
  sentEmails: CapturedEmail[];
  close(): Promise<void>;
}

/** Runs every migration.sql in order, the same SQL `prisma migrate deploy` applies. */
function applyMigrations(dbFile: string): void {
  const db = new SqliteDb(dbFile);
  try {
    const migrations = fs
      .readdirSync(MIGRATIONS_DIR, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort();
    for (const name of migrations) {
      db.exec(
        fs.readFileSync(
          path.join(MIGRATIONS_DIR, name, 'migration.sql'),
          'utf8',
        ),
      );
    }
  } finally {
    db.close();
  }
}

/**
 * Test-only settings. First clears anything inherited from the machine that
 * could send real email or use another folder, then sets safe values. The app
 * checks these at start-up and refuses to run without valid ones. The JWT
 * secrets are new random values on every run.
 */
function setTestEnv(): void {
  for (const key of [
    'SMTP_HOST',
    'SMTP_PORT',
    'SMTP_USER',
    'SMTP_PASS',
    'SMTP_FROM',
    'BACKUP_DIR',
    'PORT',
  ]) {
    delete process.env[key];
  }
  process.env.NODE_ENV = 'test';
  process.env.DATABASE_URL = 'file:./e2e.db';
  process.env.STORAGE_ROOT = './storage';
  process.env.FRONTEND_URL = 'http://localhost:5173';
  process.env.JWT_ACCESS_SECRET = randomBytes(48).toString('hex');
  process.env.JWT_REFRESH_SECRET = randomBytes(48).toString('hex');
}

/**
 * Starts a fresh copy of the real app for one test file. Call `close()` in
 * `afterAll`. If setup fails partway, everything made so far is removed
 * before the error is passed on.
 */
export async function createTestApp(): Promise<TestApp> {
  // 1. A new, empty folder for this run, such as %TEMP%\vault-e2e-a1B2c3.
  //    The random suffix keeps parallel test files apart.
  const previousCwd = process.cwd();
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vault-e2e-'));
  let app: INestApplication | undefined;
  let prisma: PrismaServiceType | undefined;

  // Stops the app, releases the database file (Windows can't delete an open
  // one), goes back to the original folder and deletes the temporary one.
  const cleanUp = async () => {
    try {
      await app?.close();
      await prisma?.$disconnect();
    } finally {
      process.chdir(previousCwd);
      fs.rmSync(tmpDir, {
        recursive: true,
        force: true,
        maxRetries: 5, // Windows can hold a file for a moment after closing
        retryDelay: 200,
      });
    }
  };

  try {
    // 2. Move into the temporary folder BEFORE loading the app: AppModule reads
    //    .env from the current folder as soon as it loads, and the temporary
    //    folder has none, so the developer's .env is never read.
    process.chdir(tmpDir);
    if (fs.existsSync(path.join(tmpDir, '.env'))) {
      throw new Error(
        'Temporary test folder unexpectedly contains a .env file',
      );
    }

    // 3. Test-only settings, then an empty database built from the migrations.
    setTestEnv();
    applyMigrations(path.join(tmpDir, 'e2e.db'));

    // 4. Load the app now. A normal `import` at the top of the file would load
    //    it before step 2. The `as typeof import(...)` keeps the types.
    /* eslint-disable @typescript-eslint/no-require-imports */
    const { AppModule } =
      require('../src/app.module') as typeof import('../src/app.module');
    const { EmailService } =
      require('../src/email/email.service') as typeof import('../src/email/email.service');
    const { PrismaService } =
      require('../src/prisma/prisma.service') as typeof import('../src/prisma/prisma.service');
    /* eslint-enable @typescript-eslint/no-require-imports */

    // 5. Email stub: records what would have been sent instead of sending it.
    const sentEmails: CapturedEmail[] = [];
    const emailStub = {
      isConfigured: () => false,
      sendVerificationEmail: (to: string) => {
        sentEmails.push({ type: 'verification', to: [to] });
        return Promise.resolve();
      },
      sendAdminApprovalNotification: (_user: string, admins: string[]) => {
        sentEmails.push({ type: 'admin-approval', to: admins });
        return Promise.resolve();
      },
    };

    // 6. Build the whole real app, with only the email service swapped out.
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(EmailService)
      .useValue(emailStub)
      .compile();
    const testPrisma = moduleRef.get(PrismaService);
    const testApp = moduleRef.createNestApplication();
    prisma = testPrisma; // remembered so cleanUp can close them
    app = testApp;

    // 7. main.ts doesn't run in tests, so copy its request handling: cookies
    //    and DTO validation. Helmet, CORS, the production /api prefix and
    //    serving the client are left out, so tests call /documents, not
    //    /api/documents.
    testApp.use(cookieParser());
    testApp.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );

    // 8. Start it without opening a network port; supertest sends requests
    //    straight in.
    await testApp.init();

    return {
      app: testApp,
      prisma: testPrisma,
      sentEmails,
      close: cleanUp,
    };
  } catch (error) {
    // Setup failed: remove what was made so far, then report the original error.
    await cleanUp().catch(() => undefined);
    throw error;
  }
}

/**
 * Reads a PDF from test/fixtures. alpha.pdf and bravo.pdf are one-page PDFs
 * printed by a browser, whose text is 'Alpha site survey' and 'Bravo site
 * survey', plus an image of random pixels.
 *
 * They are deliberately over 64 KB. Smaller uploads can arrive as a slice of
 * a shared buffer, and pdf-parse then fails to read them: a known upload bug
 * that is out of scope for these access tests.
 */
export function loadFixture(name: string): Buffer {
  return fs.readFileSync(path.join(__dirname, 'fixtures', name));
}

/** Supertest parser that keeps a binary response body as a Buffer. */
export function binaryParser(
  res: Response,
  callback: (err: Error | null, body: Buffer) => void,
): void {
  const chunks: Buffer[] = [];
  res.on('data', (chunk: Buffer) => chunks.push(chunk));
  res.on('end', () => callback(null, Buffer.concat(chunks)));
}
