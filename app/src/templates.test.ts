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
   * Le défaut qui a mis le tableau de bord en bas de toutes les notes.
   *
   * Deux panneaux en surimpression s'étaient glissés **au milieu** d'une
   * chaîne de vues. La chaîne restait syntaxiquement valide — Vue n'a rien
   * dit, le typage non plus — mais elle avait changé de tête : les branches
   * suivantes se rattachaient à `v-if="refusProjet"`, et le `v-else` final,
   * le tableau de bord, s'affichait dès qu'aucun refus n'était en cours.
   *
   * La chaîne cassée n'est donc pas détectable en tant que telle. Ce qui
   * l'est, c'est la cause : **une surimpression n'a rien à faire dans une
   * chaîne de vues.** Elle flotte au-dessus de tout, sa condition ne regarde
   * qu'elle, et un `v-else` sur elle ne veut rien dire.
   */
  it('ne mettent aucune surimpression dans une chaîne de vues', () => {
    // Les composants dont la racine est `fixed inset-0`.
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
      /** Dernière balise ouvrante vue à chaque niveau d'indentation. */
      const precedent = new Map<number, string>()

      lignes.forEach((ligne, i) => {
        const m = ligne.match(/^(\s*)<([A-Za-z][\w-]*)/)
        if (!m) return
        const indent = m[1].length
        const balise = lignes
          .slice(i, i + 14)
          .join('\n')
          .split('>')[0]

        // Une surimpression porte sa propre condition ; ce qui la suit ne
        // doit pas s'y enchaîner.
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
