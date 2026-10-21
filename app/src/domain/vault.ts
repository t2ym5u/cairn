/**
 * Réconciliation de la liste d'entités avec les changements du disque.
 *
 * Fonctions pures, extraites pour être testables : c'est le cœur du
 * rechargement incrémental, et une erreur y ferait silencieusement diverger
 * l'affichage du contenu réel du coffre.
 */
import type { Entity } from './types'

/** Remplace l'entité de même identifiant, ou l'ajoute si elle est nouvelle. */
export function fusionner(list: Entity[], entity: Entity): Entity[] {
  const i = list.findIndex((e) => e.id === entity.id)
  if (i < 0) return [...list, entity]
  const output = [...list]
  output[i] = entity
  return output
}

export const without = (list: Entity[], id: string): Entity[] =>
  list.filter((e) => e.id !== id)

/**
 * Ferme les onglets dont la note n'existe plus et rend l'onglet à activer.
 *
 * `actif` reste inchangé s'il est toujours vivant ; sinon on bascule sur le
 * dernier onglet restant, ou sur rien du tout.
 */
export function reconcilierOnglets(
  openIds: string[],
  active: string | undefined,
  vivants: Iterable<string>,
): { openIds: string[]; active: string | undefined } {
  const existe = new Set(vivants)
  const restants = openIds.filter((id) => existe.has(id))
  return {
    openIds: restants,
    active: active && existe.has(active) ? active : restants.at(-1),
  }
}
