/**
 * Les règles de couches, vérifiées plutôt qu'écrites.
 *
 * ADR-0002 pose une règle d'hygiène — « aucun import de `@tauri-apps/*` hors
 * des adaptateurs » — qui n'a tenu jusqu'ici que par discipline. Une règle qui
 * ne tient que par discipline est exactement ce que ce produit reproche à
 * Obsidian ; autant l'appliquer à son propre code.
 */
import { describe, expect, it } from 'vitest'

/**
 * Les sources lues par Vite plutôt que par `node:fs` : la règle porte sur ce
 * que le bundler résout, et le test n'a alors besoin d'aucune API Node.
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
  it('ne laisse les API Tauri que dans les adaptateurs', () => {
    const fautifs = TOUS.filter(
      (f) =>
        importe(f.texte, /^@tauri-apps\//) &&
        !/^adapters\/tauri\//.test(f.rel) &&
        !/^features\/[^/]+\/adapters\//.test(f.rel),
    ).map((f) => f.rel)
    expect(fautifs).toEqual([])
  })

  it('garde le domaine pur : il ne connaît ni interface ni adaptateur', () => {
    const fautifs = TOUS.filter(
      (f) =>
        /(^|\/)domain\//.test(f.rel) &&
        importe(f.texte, /(^|\/)(ui|adapters)(\/|$)|\.vue$|^@tauri-apps\//),
    ).map((f) => f.rel)
    expect(fautifs).toEqual([])
  })

  it('ne laisse aucune fonctionnalité en importer une autre directement', () => {
    const fautifs: string[] = []
    for (const f of TOUS) {
      const m = f.rel.match(/^features\/([^/]+)\//)
      if (!m) continue
      for (const spec of f.texte.matchAll(/from\s+['"]([^'"]+)['"]/g)) {
        const autre = spec[1].match(/(?:^|\/)features\/([^/]+)\//)
        // Une dépendance assumée : la transcription réutilise la conversion
        // audio plutôt que d'en garder une seconde copie.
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

  it('donne un manifeste à chaque fonctionnalité du registre', async () => {
    const { FONCTIONNALITES } = await import('./features')
    const dossiers = new Set(
      TOUS.map((f) => f.rel.match(/^features\/([^/]+)\//)?.[1]).filter(Boolean),
    )
    // L'inverse n'est pas vrai : diagrammes, blocs hub et capture rapide
    // contribuent ailleurs que dans le registre et n'ont pas de manifeste.
    for (const f of FONCTIONNALITES) expect([...dossiers]).toContain(f.id)
  })
})
