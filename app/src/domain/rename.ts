/**
 * Réécriture des wikilinks lors d'un déplacement de fichier.
 *
 * Déplacer une note casse tous les liens qui la visent. Comme un lien peut
 * s'écrire de plusieurs façons — avec ou sans `.md`, avec un alias, avec une
 * ancre — la réécriture doit reconnaître toutes les formes tout en préservant
 * ce que l'auteur avait écrit.
 */

const sansExtension = (id: string): string => id.replace(/\.md$/i, '')

/** Vrai si la cible d'un lien désigne cette entité. */
export function viseEntite(cible: string, id: string): boolean {
  const c = sansExtension(cible.trim())
  return c === sansExtension(id)
}

/**
 * Réécrit les links visant `ancien` vers `nouveau`, dans un content.
 *
 * L'alias et l'ancre sont conservés tels quels : ils appartiennent à l'auteur
 * du lien, pas au fichier déplacé. L'extension `.md` est conservée seulement
 * si le lien d'origine la portait.
 */
export function remplacerLiens(content: string, ancien: string, nouveau: string): string {
  return content.replace(/\[\[([^\]\n]+?)\]\]/g, (entier, interieur: string) => {
    const [avantAlias, alias] = interieur.split('|')
    const [cible, anchor] = avantAlias.split('#')
    if (!viseEntite(cible, ancien)) return entier

    const garderExtension = /\.md$/i.test(cible.trim())
    const remplacement = garderExtension ? nouveau : sansExtension(nouveau)
    const suite = [anchor !== undefined ? `#${anchor}` : '', alias !== undefined ? `|${alias}` : '']
    return `[[${remplacement}${suite.join('')}]]`
  })
}
