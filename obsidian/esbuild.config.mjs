/**
 * Bundles the plugin into a single `main.js`, as Obsidian loads it.
 *
 * The shared domain is read straight from `../app/src` during the transition
 * (ADR-0018, plan step 5): one source of truth while both front ends live.
 * Its packages resolve from `../app/node_modules`, so `zod` and `yaml` exist
 * once — two copies of zod would make the extraction schema a stranger to the
 * SDK that serialises it.
 */
import { builtinModules } from 'node:module'
import path from 'node:path'
import esbuild from 'esbuild'

const production = process.argv[2] === 'production'

const context = await esbuild.context({
  entryPoints: ['src/main.ts'],
  bundle: true,
  format: 'cjs',
  target: 'es2022',
  platform: 'browser',
  external: [
    'obsidian',
    'electron',
    ...builtinModules,
    ...builtinModules.map((m) => `node:${m}`),
  ],
  nodePaths: [path.resolve('../app/node_modules')],
  // The app's source never names Vue in the modules the plugin pulls in;
  // should it start to, the build fails here rather than ship a framework.
  logLevel: 'info',
  sourcemap: production ? false : 'inline',
  treeShaking: true,
  minify: production,
  outfile: 'main.js',
})

if (production) {
  await context.rebuild()
  await context.dispose()
} else {
  await context.watch()
}
