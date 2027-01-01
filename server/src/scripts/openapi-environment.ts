/*
Environment for generate-openapi.ts, imported before AppModule. ConfigModule
reads .env from the working folder, so the script runs in an empty temporary
folder, and the required settings get placeholders. Nothing connects to them.
*/

import { mkdtempSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';

process.chdir(mkdtempSync(join(tmpdir(), 'vault-openapi-')));

process.env.NODE_ENV = 'development';
process.env.DATABASE_URL = 'file:./unused.db';
process.env.STORAGE_ROOT = './unused';
process.env.JWT_ACCESS_SECRET = 'a'.repeat(32);
process.env.JWT_REFRESH_SECRET = 'b'.repeat(32);
