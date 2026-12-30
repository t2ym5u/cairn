/**
 * The plugin reaches the application's code through `src/core.ts` only, and
 * `core.ts` reaches pure modules only — nothing that drags in Vue, Tauri or a
 * Vite-only import. Same rule as `architecture.test.ts` on the app side.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'

const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f)
    return statSync(p).isDirectory() ? files(p) : p.endsWith('.ts') ? [p] : []
  })

const imports = (path: string): string[] =>
  [...readFileSync(path, 'utf8').matchAll(/from\s+'([^']+)'/g)].map((m) => m[1])

it('only core.ts imports from the application', () => {
  for (const f of files('src')) {
    if (f.endsWith('core.ts')) continue
    for (const spec of imports(f)) expect(spec, f).not.toMatch(/app\/src/)
  }
})

it('core.ts imports no adapter that needs Tauri, Vue or Vite', () => {
  for (const spec of imports('src/core.ts')) {
    if (!spec.startsWith('../../app/src/')) continue
    const base = spec.replace('../../app/src/', '../app/src/')
    const target = [`${base}.ts`, `${base}/index.ts`].find((p) => existsSync(p))
    expect(target, spec).toBeDefined()
    const text = readFileSync(target as string, 'utf8')
    expect(text, spec).not.toMatch(/from '@tauri-apps|from 'vue'|\?raw'/)
  }
})
