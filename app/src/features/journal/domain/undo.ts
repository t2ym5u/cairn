/**
 * Undoing the last operation, from the log.
 *
 * Git is the real safety net, and it stays the one for anything older. But
 * reverting a commit means leaving the application in the middle of what one
 * was doing, and nobody does that — so the mistake one just made has to be
 * reversible **here**.
 *
 * This module decides *what* to undo and *whether it still can be*; the
 * application performs it. Keeping the decision pure is what lets every case
 * below be tested, including the ones that refuse.
 */
import type { BulkField, Change } from '../../api'
import type { Entry, Operation } from './journal'

export type Repair =
  /** Rename the note back, and rewrite the links that followed it. */
  | { kind: 'renommer'; de: string; vers: string; liens: string[] }
  /** Recreate a deleted note from the content the log kept. */
  | { kind: 'recreer'; id: string; content: string }
  /** Put a tag back on the notes it was taken from. */
  | { kind: 'retablirTag'; tag: string; retirer?: string; notes: string[] }
  /** Put a domain back on the notes it was moved off. */
  | { kind: 'retablirDomaine'; area: string; notes: string[] }
  /**
   * Put back what a bulk gesture replaced. Notes edited since are left alone;
   * that check needs the note itself, so it is `bulk.revert`'s, not this one.
   */
  | { kind: 'restaurer'; field: BulkField; changes: Change[] }
  /** Delete the entities an extraction created. */
  | { kind: 'supprimer'; ids: string[] }

export type Refusal =
  /** Nothing has been logged yet. */
  | { reason: 'nothing' }
  /** The operation is not one this module knows how to reverse. */
  | { reason: 'irreversible'; op: Operation }
  /** Something has changed since; undoing would now destroy other work. */
  | { reason: 'stale'; op: Operation }

/**
 * What undoing the last entry would do, or why it will not.
 *
 * `exists` is the current state of the vault. It is what makes the difference
 * between « this can be put back » and « putting this back would overwrite
 * something that has arrived since » — a check worth more than the feature
 * itself, because an undo that destroys is worse than no undo.
 */
export function repair(
  entryList: Entry[],
  exists: (id: string) => boolean,
): Repair | Refusal {
  const last = entryList.at(-1)
  if (!last) return { reason: 'nothing' }
  const op = last.op

  switch (op.kind) {
    case 'rename':
    case 'move':
      // The note must still be where the operation left it, and its old name
      // must still be free.
      if (!exists(op.to)) return { reason: 'stale', op }
      if (exists(op.id)) return { reason: 'stale', op }
      return { kind: 'renommer', de: op.to, vers: op.id, liens: op.links }

    case 'delete':
      if (op.content === undefined) return { reason: 'irreversible', op }
      if (exists(op.id)) return { reason: 'stale', op }
      return { kind: 'recreer', id: op.id, content: op.content }

    case 'tag-rename':
      return { kind: 'retablirTag', tag: op.from, retirer: op.to, notes: op.notes }

    case 'tag-delete':
      return { kind: 'retablirTag', tag: op.from, notes: op.notes }

    case 'area-set':
      return { kind: 'retablirDomaine', area: op.from, notes: op.notes }

    case 'bulk-set': {
      const present = op.changes.filter((c) => exists(c.id))
      if (!present.length) return { reason: 'stale', op }
      return { kind: 'restaurer', field: op.field, changes: present }
    }

    case 'extract': {
      // Only what still exists is removed: a note the user has since edited
      // and kept is theirs now.
      const present = op.created.filter(exists)
      if (!present.length) return { reason: 'stale', op }
      return { kind: 'supprimer', ids: present }
    }

    // Creating a note and opening a vault are not mistakes to undo: deleting
    // what someone just made would be a worse surprise than leaving it.
    case 'create':
    case 'vault':
    case 'undo':
      return { reason: 'irreversible', op }
  }
}

export const isRefusal = (r: Repair | Refusal): r is Refusal => 'reason' in r
