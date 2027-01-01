/*
The API docs page and its JSON spec are served outside production only.
Starts the compiled server (see built-app.ts), so run `npx nest build` first.
*/

import { BuiltApp, startBuiltApp } from './built-app';

/** True if the URL answers with the Swagger UI page or the OpenAPI spec. */
async function servesDocs(url: string): Promise<boolean> {
  const res = await fetch(url);
  const body = await res.text();
  return res.ok && (body.includes('swagger-ui') || body.includes('"openapi"'));
}

describe('API docs (e2e)', () => {
  let app: BuiltApp | undefined;

  afterEach(async () => {
    await app?.stop();
    app = undefined;
  });

  it('are served outside production', async () => {
    app = await startBuiltApp();
    expect(await servesDocs(`${app.url}/docs`)).toBe(true);
    expect(await servesDocs(`${app.url}/docs-json`)).toBe(true);
  });

  it('are not served in production', async () => {
    app = await startBuiltApp({ nodeEnv: 'production' });
    for (const path of ['/docs', '/docs-json', '/api/docs', '/api/docs-json']) {
      expect(await servesDocs(`${app.url}${path}`), path).toBe(false);
    }
  });
});
