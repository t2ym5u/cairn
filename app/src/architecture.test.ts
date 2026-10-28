/**
 * The layering rules, checked rather than written down.
 *
 * ADR-0002 states a hygiene rule — « no `@tauri-apps/*` import outside the
 * adapters » — which until now held by discipline alone. A rule that holds by
 * discipline alone is exactly what this product holds against Obsidian; it may
 * as well apply to its own code.
 */
import { describe, expect, it } from 'vitest'

/**
 * Sources read through Vite rather than `node:fs`: the rule is about what the
 * bundler resolves, and the test then needs no Node API at all.
 */
const SOURCES = import.meta.glob('./**/*.{ts,vue}', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>

const ALL = Object.entries(SOURCES)
  .filter(([rel]) => !rel.endsWith('.test.ts'))
  .map(([rel, textOf]) => ({ rel: rel.replace(/^\.\//, ''), textOf }))

const importe = (textOf: string, pattern: RegExp): boolean =>
  [...textOf.matchAll(/from\s+['"]([^'"]+)['"]/g)].some((m) => pattern.test(m[1]))

describe('the layers', () => {
  it('leaves the Tauri APIs in the adapters only', () => {
    const offenders = ALL.filter(
      (f) =>
        importe(f.textOf, /^@tauri-apps\//) &&
        !/^adapters\/tauri\//.test(f.rel) &&
        !/^features\/[^/]+\/adapters\//.test(f.rel),
    ).map((f) => f.rel)
    expect(offenders).toEqual([])
  })

  it('keeps the domain pure: it knows neither interface nor adapter', () => {
    const offenders = ALL.filter(
      (f) =>
        /(^|\/)domain\//.test(f.rel) &&
        importe(f.textOf, /(^|\/)(ui|adapters)(\/|$)|\.vue$|^@tauri-apps\//),
    ).map((f) => f.rel)
    expect(offenders).toEqual([])
  })

  it('lets no feature import another one directly', () => {
    const offenders: string[] = []
    for (const f of ALL) {
      const m = f.rel.match(/^features\/([^/]+)\//)
      if (!m) continue
      for (const spec of f.textOf.matchAll(/from\s+['"]([^'"]+)['"]/g)) {
        const other = spec[1].match(/(?:^|\/)features\/([^/]+)\//)
        // One dependency we own up to: transcription reuses the audio conversion
        // rather than keeping a second copy of it.
        if (
          other &&
          other[1] !== m[1] &&
          !(m[1] === 'transcription' && other[1] === 'audio')
        ) {
          offenders.push(`${f.rel} → ${spec[1]}`)
        }
      }
    }
    expect(offenders).toEqual([])
  })

  /**
   * A template ref binds **by name**: `ref="host"` reaches the script's
   * `host` and nothing else. Nothing checks that — not TypeScript, which sees
   * a string, and not `vue-tsc`. So a rename that moves the declaration and
   * leaves the attribute behind compiles, and the ref simply stays
   * `undefined`; a `!` on it then turns the silence into a crash somewhere
   * else entirely.
   *
   * That is how the English pass took the block editor and the source editor
   * down at once, each blaming a Milkdown internal.
   */
  it('binds every template ref to a variable that exists', () => {
    const offenders: string[] = []
    for (const f of ALL) {
      if (!f.rel.endsWith('.vue')) continue
      const cut = f.textOf.indexOf('<template>')
      if (cut < 0) continue
      const script = f.textOf.slice(0, cut)
      const template = f.textOf.slice(cut)
      for (const m of template.matchAll(/\sref="([A-Za-zÀ-ÿ0-9_]+)"/g)) {
        const declared = new RegExp(`\\b(?:const|let|var)\\s+${m[1]}\\b`)
        if (!declared.test(script)) offenders.push(`${f.rel}: ref="${m[1]}"`)
      }
    }
    expect(offenders).toEqual([])
  })

  it('gives every feature in the registry a manifest', async () => {
    const { FEATURES } = await import('./features')
    const folders = new Set(
      ALL.map((f) => f.rel.match(/^features\/([^/]+)\//)?.[1]).filter(Boolean),
    )
    // The converse is not true: diagrams, hub blocks and quick capture
    // contribute outside the registry and have no manifest.
    for (const f of FEATURES) expect([...folders]).toContain(f.id)
  })
})
