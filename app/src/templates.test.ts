/**
 * What Biome cannot see in a Vue template.
 *
 * Biome only reads the `<script>` block of a `.vue` file — half the code in
 * that directory escapes it. Two `eslint-plugin-vue` rules were catching real
 * defects there, so they become tests instead: that is this repository's
 * convention for everything specific to it (`architecture.test.ts`,
 * `i18n/i18n.test.ts`).
 *
 * The third thing lost — template formatting — has no equivalent, and is a
 * debt we own up to, recorded in the ROADMAP.
 */
import { describe, expect, it } from 'vitest'

const SOURCES = import.meta.glob('./**/*.vue', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>

const gabarit = (brut: string): string => {
  const i = brut.indexOf('<template>')
  const j = brut.lastIndexOf('</template>')
  return i < 0 || j <= i ? '' : brut.slice(i + 10, j)
}

/** Bindings injected into every component, which a loop must never eclipse. */
const INJECTES = ['t', 'locale']

const BOUCLE = /v-for="\(?\s*([\w$]+)/g

describe('les gabarits', () => {
  /**
   * The defect that bit four times.
   *
   * `v-for="t in tags"` shadows the injected translator: the call `t('…')`
   * then calls the tag. Nothing crashes — the string shows up raw, or the
   * type shows up instead of its label — and that is why it goes unnoticed.
   * Fixed by hand in `TagManager`, `Tags`, `NewNote` and `Settings`; found in
   * `Search` by the linter, three times over.
   */
  it('let no loop shadow an injected binding', () => {
    const fautifs: string[] = []
    for (const [chemin, brut] of Object.entries(SOURCES)) {
      for (const m of gabarit(brut).matchAll(BOUCLE)) {
        if (INJECTES.includes(m[1])) fautifs.push(`${chemin} : v-for="${m[1]} in …"`)
      }
    }
    expect(fautifs).toEqual([])
  })

  /**
   * The defect that put the dashboard underneath every note.
   *
   * Two overlay panels had slipped **into the middle** of a chain of views.
   * The chain stayed syntactically valid — Vue said nothing, nor did the type
   * checker — but it had changed its head: the following branches now hung off
   * `v-if="refusProjet"`, and the final `v-else`, the dashboard, showed up
   * whenever no refusal was in progress.
   *
   * The broken chain is therefore not detectable as such. What is, is the
   * cause: **an overlay has no business inside a chain of views.** It floats
   * above everything, its condition concerns only itself, and a `v-else` on it
   * means nothing.
   */
  it('put no overlay inside a chain of views', () => {
    // The components whose root is `fixed inset-0`.
    const surimpressions = new Set<string>()
    for (const [chemin, brut] of Object.entries(SOURCES)) {
      const premier = gabarit(brut).trim().split('\n').slice(0, 4).join(' ')
      if (/fixed inset-0/.test(premier)) {
        surimpressions.add(chemin.split('/').pop()!.replace('.vue', ''))
      }
    }

    const estSurimpression = (nom: string) =>
      [...surimpressions].some((n) => nom === n || nom.endsWith(n))

    const fautifs: string[] = []
    for (const [chemin, brut] of Object.entries(SOURCES)) {
      const lignes = gabarit(brut).split('\n')
      /** Last opening tag seen at each indentation level. */
      const precedent = new Map<number, string>()

      lignes.forEach((ligne, i) => {
        const m = ligne.match(/^(\s*)<([A-Za-z][\w-]*)/)
        if (!m) return
        const indent = m[1].length
        const balise = lignes
          .slice(i, i + 14)
          .join('\n')
          .split('>')[0]

        // An overlay carries its own condition; what follows it must not
        // chain onto it.
        if (
          /\sv-else(-if)?[=\s>]/.test(balise) &&
          estSurimpression(precedent.get(indent) ?? '')
        ) {
          fautifs.push(`${chemin}:${i + 1} <${m[2]}> après <${precedent.get(indent)}>`)
        }
        precedent.set(indent, m[2])
      })
    }
    expect(fautifs).toEqual([])
  })

  /**
   * `v-html` stays allowed, but never without its reason written down.
   *
   * That was the point of keeping the rule on rather than switching it off: it
   * forces the argument to be written. Three categories checked so far — the
   * logo, Markdown rendered with `html: false`, and catalogue messages.
   */
  it('justifient chaque `v-html`', () => {
    const fautifs: string[] = []
    for (const [chemin, brut] of Object.entries(SOURCES)) {
      const lignes = gabarit(brut).split('\n')
      lignes.forEach((ligne, i) => {
        // `v-html=` and not `v-html`: the justification line contains the word
        // too, and so flagged itself as a fault.
        if (!ligne.includes('v-html=')) return
        const amont = lignes.slice(Math.max(0, i - 8), i).join('\n')
        if (!/<!--\s*v-html\s*:/.test(amont)) fautifs.push(`${chemin}:${i + 1}`)
      })
    }
    expect(fautifs).toEqual([])
  })
})
