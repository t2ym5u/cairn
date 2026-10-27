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

const TOUS = Object.entries(SOURCES)
  .filter(([rel]) => !rel.endsWith('.test.ts'))
  .map(([rel, texte]) => ({ rel: rel.replace(/^\.\//, ''), texte }))

const importe = (texte: string, motif: RegExp): boolean =>
  [...texte.matchAll(/from\s+['"]([^'"]+)['"]/g)].some((m) => motif.test(m[1]))

describe('les couches', () => {
  it('leaves the Tauri APIs in the adapters only', () => {
    const fautifs = TOUS.filter(
      (f) =>
        importe(f.texte, /^@tauri-apps\//) &&
        !/^adapters\/tauri\//.test(f.rel) &&
        !/^features\/[^/]+\/adapters\//.test(f.rel),
    ).map((f) => f.rel)
    expect(fautifs).toEqual([])
  })

  it('keeps the domain pure: it knows neither interface nor adapter', () => {
    const fautifs = TOUS.filter(
      (f) =>
        /(^|\/)domain\//.test(f.rel) &&
        importe(f.texte, /(^|\/)(ui|adapters)(\/|$)|\.vue$|^@tauri-apps\//),
    ).map((f) => f.rel)
    expect(fautifs).toEqual([])
  })

  it('lets no feature import another one directly', () => {
    const fautifs: string[] = []
    for (const f of TOUS) {
      const m = f.rel.match(/^features\/([^/]+)\//)
      if (!m) continue
      for (const spec of f.texte.matchAll(/from\s+['"]([^'"]+)['"]/g)) {
        const autre = spec[1].match(/(?:^|\/)features\/([^/]+)\//)
        // One dependency we own up to: transcription reuses the audio conversion
        // rather than keeping a second copy of it.
        if (
          autre &&
          autre[1] !== m[1] &&
          !(m[1] === 'transcription' && autre[1] === 'audio')
        ) {
          fautifs.push(`${f.rel} → ${spec[1]}`)
        }
      }
    }
    expect(fautifs).toEqual([])
  })

  it('gives every feature in the registry a manifest', async () => {
    const { FEATURES } = await import('./features')
    const dossiers = new Set(
      TOUS.map((f) => f.rel.match(/^features\/([^/]+)\//)?.[1]).filter(Boolean),
    )
    // The converse is not true: diagrams, hub blocks and quick capture
    // contribute outside the registry and have no manifest.
    for (const f of FEATURES) expect([...dossiers]).toContain(f.id)
  })
})
