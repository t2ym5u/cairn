/**
 * Ce que Biome ne voit pas dans un gabarit Vue.
 *
 * Biome ne lit que le bloc `<script>` d'un fichier `.vue` — la moitié du code
 * de ce répertoire lui échappe. Deux règles d'`eslint-plugin-vue` y attrapaient
 * de vrais défauts, et elles deviennent donc des tests : c'est la convention
 * du dépôt pour tout ce qui lui est propre (`architecture.test.ts`,
 * `i18n/i18n.test.ts`).
 *
 * La troisième chose perdue — le formatage des gabarits — n'a pas d'équivalent
 * et c'est une dette assumée, inscrite dans la ROADMAP.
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
   * Le défaut qui a mordu quatre fois.
   *
   * `v-for="t in tags"` éclipse le traducteur injecté : l'appel `t('…')`
   * appelle alors le tag. Rien ne plante — la chaîne s'affiche brute, ou le
   * type s'affiche à la place de son libellé — et c'est pour ça que ça passe
   * inaperçu. Corrigé à la main dans `TagManager`, `Tags`, `NewNote` et
   * `Settings` ; découvert dans `Search` par le linteur, trois fois.
   */
  it('ne laissent aucune boucle éclipser une liaison injectée', () => {
    const fautifs: string[] = []
    for (const [chemin, brut] of Object.entries(SOURCES)) {
      for (const m of gabarit(brut).matchAll(BOUCLE)) {
        if (INJECTES.includes(m[1])) fautifs.push(`${chemin} : v-for="${m[1]} in …"`)
      }
    }
    expect(fautifs).toEqual([])
  })

  /**
   * `v-html` reste permis, mais jamais sans sa raison écrite.
   *
   * C'était l'intérêt de garder la règle active plutôt que de l'éteindre :
   * elle force à écrire l'argument. Trois catégories vérifiées à ce jour — le
   * logo, le Markdown rendu avec `html: false`, et les messages du catalogue.
   */
  it('justifient chaque `v-html`', () => {
    const fautifs: string[] = []
    for (const [chemin, brut] of Object.entries(SOURCES)) {
      const lignes = gabarit(brut).split('\n')
      lignes.forEach((ligne, i) => {
        // `v-html=` et non `v-html` : la ligne de justification contient le
        // mot elle aussi, et se signalait donc comme une faute.
        if (!ligne.includes('v-html=')) return
        const amont = lignes.slice(Math.max(0, i - 8), i).join('\n')
        if (!/<!--\s*v-html\s*:/.test(amont)) fautifs.push(`${chemin}:${i + 1}`)
      })
    }
    expect(fautifs).toEqual([])
  })
})
