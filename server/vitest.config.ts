/*
Vitest config for unit tests: the .spec.ts files under src/. The e2e tests have
their own config in vitest.e2e.config.ts.
*/

import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['src/**/*.spec.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      reportsDirectory: './coverage',
    },
  },
});
