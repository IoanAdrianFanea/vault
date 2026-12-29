/*
Vitest config for the client tests: the *.spec.ts(x) files next to the code in
src/. It reuses vite.config.ts and runs the tests in jsdom, a simulated browser.
*/

import { defineConfig, mergeConfig } from 'vitest/config'
import viteConfig from './vite.config.ts'

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      environment: 'jsdom',
      include: ['src/**/*.spec.{ts,tsx}'],
      setupFiles: ['./src/test/setup.ts'],
      // Undo vi.stubGlobal and vi.spyOn after every test.
      unstubGlobals: true,
      restoreMocks: true,
    },
  }),
)
