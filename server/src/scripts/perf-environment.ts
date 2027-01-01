/*
Environment for perf-benchmark.ts, imported before AppModule. The app changes
the database when it starts, so the benchmark runs on a throwaway copy of
perf.db in a new temporary folder. The script moves into that folder, which
has no .env, and clears anything inherited that could send email.
*/
// Direct fs usage allowed: performance benchmark script, copying the seeded database to a temporary folder.

import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { backupFileName } from '../backup/backup.service';

/** The folder perf-seed.ts built, given on the command line. */
export const seedFolder = path.resolve(
  process.argv[2] ?? path.join(os.tmpdir(), 'vault-perf'),
);
export const workDir = fs.mkdtempSync(
  path.join(os.tmpdir(), 'vault-perf-run-'),
);

fs.copyFileSync(
  path.join(seedFolder, 'perf.db'),
  path.join(workDir, 'perf.db'),
);
fs.mkdirSync(path.join(workDir, 'storage'));
// The app backs up the database at start-up when no backup is under a day
// old. A fresh empty backup file stops that copy running during the timings.
fs.mkdirSync(path.join(workDir, 'backups'));
fs.writeFileSync(path.join(workDir, 'backups', backupFileName(new Date())), '');

for (const key of [
  'SMTP_HOST',
  'SMTP_PORT',
  'SMTP_USER',
  'SMTP_PASS',
  'SMTP_FROM',
  'PORT',
]) {
  delete process.env[key];
}
process.chdir(workDir);
process.env.NODE_ENV = 'development';
process.env.DATABASE_URL = `file:${path.join(workDir, 'perf.db')}`;
process.env.STORAGE_ROOT = path.join(workDir, 'storage');
process.env.BACKUP_DIR = path.join(workDir, 'backups');
process.env.FRONTEND_URL = 'http://localhost:5173';
process.env.JWT_ACCESS_SECRET = 'a'.repeat(48);
process.env.JWT_REFRESH_SECRET = 'b'.repeat(48);
