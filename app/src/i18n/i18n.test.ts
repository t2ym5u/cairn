/**
 * Les règles du multi-langue, vérifiées plutôt qu'écrites.
 *
 * Une traduction se dégrade en silence : une chaîne ajoutée en dur dans un
 * gabarit reste française pour toujours sans que rien ne proteste, et une clé
 * de fonctionnalité glissée dans le catalogue global ne se voit qu'au moment
 * de supprimer la fonctionnalité. Ces quatre tests sont le filet.
 */
import { describe, expect, it } from 'vitest'
import { FONCTIONNALITES } from '../features'
import { catalogue } from './index'
import en from './en'
import fr from './fr'

/** Les gabarits *et* les modules : une table de libellés vit dans un `.ts`. */
const SOURCES = import.meta.glob(['../**/*.vue', '../**/*.ts'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>

const camel = (id: string) =>
  id
    .split('-')
    .map((p, i) => (i ? p[0].toUpperCase() + p.slice(1) : p))
    .join('')

describe('les catalogues', () => {
  it('couvrent les mêmes clés dans les deux langues', () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(fr).sort())
    for (const f of FONCTIONNALITES) {
      if (!f.messages) continue
      expect({ [f.id]: Object.keys(f.messages.en ?? {}).sort() }).toEqual({
        [f.id]: Object.keys(f.messages.fr ?? {}).sort(),
      })
    }
  })

  /**
   * La règle posée avec l'isolation : une fonctionnalité porte ses chaînes.
   * Sans ce test, rien n'empêche d'en déposer une dans le catalogue global —
   * et la supprimer laisserait alors une clé orpheline.
   */
  it('rangent chaque clé de fonctionnalité sous son identifiant', () => {
    for (const f of FONCTIONNALITES) {
      for (const langue of Object.values(f.messages ?? {})) {
        for (const cle of Object.keys(langue)) {
          expect({ [f.id]: cle.startsWith(`${camel(f.id)}.`) }).toEqual({ [f.id]: true })
        }
      }
    }
  })

  it('ne laissent aucune clé de fonctionnalité dans le catalogue du noyau', () => {
    const prefixes = FONCTIONNALITES.map((f) => `${camel(f.id)}.`)
    const intruses = Object.keys(fr).filter((c) => prefixes.some((p) => c.startsWith(p)))
    expect(intruses).toEqual([])
  })

  it('fusionnent noyau et fonctionnalités sans perdre de clé', () => {
    const tout = catalogue('en')
    expect(Object.keys(tout).length).toBeGreaterThan(Object.keys(en).length)
    for (const c of Object.keys(en)) expect(tout).toHaveProperty(c)
    for (const f of FONCTIONNALITES) {
      for (const c of Object.keys(f.messages?.en ?? {})) expect(tout).toHaveProperty(c)
    }
  })

  it('n’ont aucune clé morte : tout ce qui est traduit est appelé', () => {
    // On relève toute chaîne en forme de clé, et pas seulement les `t('…')` :
    // une clé passe aussi par un ternaire ou une variable. Trop large rend le
    // test indulgent, ce qui est le bon sens de l'erreur pour une clé morte.
    const appels = new Set<string>()
    for (const [chemin, texte] of Object.entries(SOURCES)) {
      // Les catalogues eux-mêmes ne comptent pas : une clé n'est pas vivante
      // parce qu'elle est traduite, mais parce que quelqu'un la demande.
      if (/\/i18n\/(fr|en)\.ts$/.test(chemin)) continue
      for (const m of texte.matchAll(/'([a-z][\w-]*(?:\.[\w-]+)+)'/g)) appels.add(m[1])
      // Les clés construites, comme `settings.langue.${l}`. Le motif est
      // ancré sur le dos-d'accent : sans ancrage, un fragment quelconque de
      // littéral gabarit — un « s » — devenait un préfixe qui validait tout.
      for (const m of texte.matchAll(/`([a-z][\w-]*(?:\.[\w-]+)*\.)\$\{/g))
        appels.add(m[1])
      // Les options d'un `select` sont traduites sous leur préfixe, par une
      // clé entièrement construite : `${c.optionsPrefixe}.${o}`.
      for (const m of texte.matchAll(/optionsPrefixe: '(\w+)'/g)) appels.add(`${m[1]}.`)
    }
    const vivante = (c: string) =>
      appels.has(c) || [...appels].some((a) => a && c.startsWith(a))

    expect(Object.keys(fr).filter((c) => !vivante(c))).toEqual([])
    for (const f of FONCTIONNALITES) {
      const mortes = Object.keys(f.messages?.fr ?? {}).filter((c) => !vivante(c))
      expect({ [f.id]: mortes }).toEqual({ [f.id]: [] })
    }
  })
})

describe('les scripts', () => {
  /**
   * Les tables de libellés sont le second endroit où le français repousse.
   *
   * Une exception assumée : les noms de langues, écrits dans leur propre
   * langue — quelqu'un tombé dans la mauvaise doit reconnaître la sienne.
   */
  const TOLERE = ['Système / System', 'Français']

  it('ne gardent aucun libellé français en dur', () => {
    const fautifs: string[] = []
    for (const [chemin, brut] of Object.entries(SOURCES)) {
      if (!chemin.endsWith('.vue')) continue
      const i = brut.indexOf('<template>')
      const script = (i < 0 ? brut : brut.slice(0, i))
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/\/\/[^\n]*/g, '')
      for (const m of script.matchAll(/'((?:[^'\\\n]|\\.)*)'/g)) {
        const v = m[1]
        if (!/[àâäçéèêëîïôöùûüÿœæÀÂÄÇÉÈÊËÎÏÔÖÙÛÜŸŒÆ]/.test(v)) continue
        if (TOLERE.includes(v)) continue
        fautifs.push(`${chemin}: ${v.slice(0, 50)}`)
      }
    }
    expect(fautifs).toEqual([])
  })
})

describe('les gabarits', () => {
  /**
   * Le test qui empêche la traduction de pourrir.
   *
   * Un accent dans un nœud de texte ou un `title=` signifie une chaîne écrite
   * en dur : elle resterait française dans l'interface anglaise. Les
   * commentaires HTML et le contenu de `<code>` ne comptent pas.
   */
  it('ne contiennent plus de français en dur', () => {
    const fautifs: string[] = []
    for (const [chemin, brut] of Object.entries(SOURCES)) {
      if (!chemin.endsWith('.vue')) continue
      const i = brut.indexOf('<template>')
      const j = brut.lastIndexOf('</template>')
      if (i < 0 || j <= i) continue
      const tpl = brut
        .slice(i + 10, j)
        .replace(/<!--[\s\S]*?-->/g, '')
        .replace(/<code[\s\S]*?<\/code>/g, '')
        .replace(/<pre[\s\S]*?<\/pre>/g, '')
        // Les expressions Vue sont du code, pas du texte affiché.
        .replace(/\{\{[\s\S]*?\}\}/g, '')
        .replace(/\s(?::|@|v-)[\w:.-]+="[^"]*"/g, '')
      for (const ligne of tpl.split('\n')) {
        if (/[àâäçéèêëîïôöùûüÿœæÀÂÄÇÉÈÊËÎÏÔÖÙÛÜŸŒÆ]/.test(ligne)) {
          fautifs.push(`${chemin}: ${ligne.trim().slice(0, 70)}`)
        }
      }
    }
    expect(fautifs).toEqual([])
  })
})
