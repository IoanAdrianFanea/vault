/*
Vitest config for end-to-end tests in test/. Each file starts the real app
against its own temporary database (see test/e2e-app.ts).
*/

import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['test/**/*.e2e-spec.ts'],
    // Child processes, not worker threads: the harness calls process.chdir(),
    // which worker threads don't support. Each file still runs in parallel.
    pool: 'forks',
    testTimeout: 60_000,
    hookTimeout: 60_000,
  },
});
