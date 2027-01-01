/*
Writes the OpenAPI description of the API to openapi.yaml (`npm run openapi`).
It starts the app in preview mode, which registers routes without creating
any services, so it needs no .env, database or file storage. Run it after
`nest build`: the Swagger plugin only runs at build time.
*/

// Must stay the first import: it prepares the environment AppModule reads on import.
import './openapi-environment';
import { writeFileSync } from 'fs';
import { resolve } from 'path';
import { NestFactory } from '@nestjs/core';
import { dump } from 'js-yaml';
import { AppModule } from '../app.module';
import { buildOpenApiDocument } from '../openapi';

// dist/src/scripts -> server/openapi.yaml
const OUTPUT_FILE = resolve(__dirname, '..', '..', '..', 'openapi.yaml');

async function main(): Promise<void> {
  const app = await NestFactory.create(AppModule, {
    preview: true,
    abortOnError: false,
    logger: ['error'],
  });
  const document = buildOpenApiDocument(app);
  await app.close();

  // lineWidth -1: never fold long lines, so diffs stay one line per change.
  writeFileSync(OUTPUT_FILE, dump(document, { noRefs: true, lineWidth: -1 }));
  console.log(`Wrote ${OUTPUT_FILE}`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
