/**
 * Archiving: taking what is finished out of the way, without deleting it.
 *
 * A vault grows forever. A project closed two years ago still shows up in
 * every list, every count and every search — and the cost is not storage, it
 * is attention: an indicator that includes what no longer matters stops being
 * read.
 *
 * **Archiving is a move, not a flag.** `archive/` is a folder like any other:
 * Obsidian sees it, Git tracks it, and someone who stops using Cairn still has
 * their notes where they left them. A boolean in the frontmatter would have
 * been invisible outside this application (ADR-0001).
 */
import type { Entity } from '../../../domain/types'
import { isAction, isProject } from '../../../domain/types'

export const DOSSIER_ARCHIVE = 'archive'

const JOUR = 86_400_000

/** Whether a note already lives in the archive. */
export const estArchivee = (id: string): boolean =>
  id === DOSSIER_ARCHIVE || id.startsWith(`${DOSSIER_ARCHIVE}/`)

/** Where a note goes when archived. Its path is preserved underneath. */
export const cheminArchive = (id: string): string =>
  estArchivee(id) ? id : `${DOSSIER_ARCHIVE}/${id}`

/** And back out again, for an unarchive. */
export const cheminRestaure = (id: string): string =>
  estArchivee(id) ? id.slice(DOSSIER_ARCHIVE.length + 1) : id

/**
 * Entities that are settled and have not moved for a while.
 *
 * Settled is not enough on its own: a project closed yesterday is still being
 * talked about. The delay is what separates « finished » from « forgotten ».
 */
export function archivables(
  entities: Entity[],
  jours = 180,
  maintenant = Date.now(),
): Entity[] {
  const limite = maintenant - jours * JOUR
  const regle = (e: Entity): boolean => {
    if (isProject(e)) return e.status === 'termine' || e.status === 'abandonne'
    if (isAction(e)) return e.status === 'fait' || e.status === 'annule'
    // Meetings, decisions and notes are never proposed: a decision stays
    // useful long after the project it settled, and that is the point of
    // having written it down.
    return false
  }

  return entities
    .filter((e) => !estArchivee(e.id))
    .filter(regle)
    .filter((e) => Date.parse(e.modified) < limite)
    .sort((a, b) => a.modified.localeCompare(b.modified))
}

/**
 * Entities an archive would orphan: open work attached to an archived project.
 *
 * Reported rather than cascaded. Archiving a project and silently taking its
 * live actions with it is how a system loses work; showing them lets the
 * decision be made.
 */
export function laissesEnPlan(entities: Entity[], archives: string[]): Entity[] {
  const partants = new Set(archives)
  return entities
    .filter(isAction)
    .filter((a) => a.status !== 'fait' && a.status !== 'annule')
    .filter((a) => a.project && partants.has(a.project))
}
