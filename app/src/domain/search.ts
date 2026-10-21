/**
 * Contrat partagé entre l'index et l'interface pour les extraits de recherche.
 *
 * Vit dans le domaine parce que les deux côtés en dépendent : l'index pose les
 * marques, l'interface les lit. Les caractères sont imprimables et absents de
 * tout Markdown courant — préférés à des caractères de contrôle, qui se
 * déboguent mal et se faufilent dans les outils.
 */
export const MARQUE_DEBUT = '⟦'
export const MARQUE_FIN = '⟧'

const SEPARATEUR = new RegExp(`[${MARQUE_DEBUT}${MARQUE_FIN}]`)

export interface Morceau {
  text: string
  /** Vrai pour un passage correspondant à la recherche. */
  trouve: boolean
}

/** Découpe un extrait balisé en morceaux trouvés et non trouvés. */
export const decouperExtrait = (extracted: string): Morceau[] =>
  extracted
    .split(SEPARATEUR)
    .map((text, i) => ({ text, trouve: i % 2 === 1 }))
    .filter((m) => m.text)
