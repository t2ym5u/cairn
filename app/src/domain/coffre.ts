/**
 * Réconciliation de la liste d'entités avec les changements du disque.
 *
 * Fonctions pures, extraites pour être testables : c'est le cœur du
 * rechargement incrémental, et une erreur y ferait silencieusement diverger
 * l'affichage du contenu réel du coffre.
 */
import type { Entite } from './types'

/** Remplace l'entité de même identifiant, ou l'ajoute si elle est nouvelle. */
export function fusionner(liste: Entite[], entite: Entite): Entite[] {
  const i = liste.findIndex((e) => e.id === entite.id)
  if (i < 0) return [...liste, entite]
  const sortie = [...liste]
  sortie[i] = entite
  return sortie
}

export const retirer = (liste: Entite[], id: string): Entite[] =>
  liste.filter((e) => e.id !== id)

/**
 * Ferme les onglets dont la note n'existe plus et rend l'onglet à activer.
 *
 * `actif` reste inchangé s'il est toujours vivant ; sinon on bascule sur le
 * dernier onglet restant, ou sur rien du tout.
 */
export function reconcilierOnglets(
  ouverts: string[],
  actif: string | undefined,
  vivants: Iterable<string>,
): { ouverts: string[]; actif: string | undefined } {
  const existe = new Set(vivants)
  const restants = ouverts.filter((id) => existe.has(id))
  return {
    ouverts: restants,
    actif: actif && existe.has(actif) ? actif : restants.at(-1),
  }
}
