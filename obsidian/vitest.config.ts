import path from 'node:path'
import { defineConfig } from 'vitest/config'

// `obsidian` exists only inside the application: tests get a stub, which is
// enough because the logic under test is kept out of the classes that need it.
export default defineConfig({
  resolve: {
    alias: {
      obsidian: path.resolve('test/obsidian-stub.ts'),
      // Packages the plugin imports itself resolve from the application's
      // node_modules, as esbuild's `nodePaths` does for the bundle.
      '@anthropic-ai/sdk': path.resolve('../app/node_modules/@anthropic-ai/sdk'),
      zod: path.resolve('../app/node_modules/zod'),
    },
  },
  test: { include: ['test/**/*.test.ts'] },
})
