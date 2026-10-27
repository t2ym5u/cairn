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
import type { Entree, Operation } from './journal'

export type Reparation =
  /** Rename the note back, and rewrite the links that followed it. */
  | { kind: 'renommer'; de: string; vers: string; liens: string[] }
  /** Recreate a deleted note from the content the log kept. */
  | { kind: 'recreer'; id: string; contenu: string }
  /** Put a tag back on the notes it was taken from. */
  | { kind: 'retablirTag'; tag: string; retirer?: string; notes: string[] }
  /** Delete the entities an extraction created. */
  | { kind: 'supprimer'; ids: string[] }

export type Refusal =
  /** Nothing has been logged yet. */
  | { raison: 'rien' }
  /** The operation is not one this module knows how to reverse. */
  | { raison: 'irreversible'; op: Operation }
  /** Something has changed since; undoing would now destroy other work. */
  | { raison: 'perime'; op: Operation }

/**
 * What undoing the last entry would do, or why it will not.
 *
 * `existe` is the current state of the vault. It is what makes the difference
 * between « this can be put back » and « putting this back would overwrite
 * something that has arrived since » — a check worth more than the feature
 * itself, because an undo that destroys is worse than no undo.
 */
export function reparation(
  entrees: Entree[],
  existe: (id: string) => boolean,
): Reparation | Refusal {
  const derniere = entrees.at(-1)
  if (!derniere) return { raison: 'rien' }
  const op = derniere.op

  switch (op.kind) {
    case 'rename':
    case 'move':
      // The note must still be where the operation left it, and its old name
      // must still be free.
      if (!existe(op.to)) return { raison: 'perime', op }
      if (existe(op.id)) return { raison: 'perime', op }
      return { kind: 'renommer', de: op.to, vers: op.id, liens: op.links }

    case 'delete':
      if (op.contenu === undefined) return { raison: 'irreversible', op }
      if (existe(op.id)) return { raison: 'perime', op }
      return { kind: 'recreer', id: op.id, contenu: op.contenu }

    case 'tag-rename':
      return { kind: 'retablirTag', tag: op.from, retirer: op.to, notes: op.notes }

    case 'tag-delete':
      return { kind: 'retablirTag', tag: op.from, notes: op.notes }

    case 'extract': {
      // Only what still exists is removed: a note the user has since edited
      // and kept is theirs now.
      const presentes = op.created.filter(existe)
      if (!presentes.length) return { raison: 'perime', op }
      return { kind: 'supprimer', ids: presentes }
    }

    // Creating a note and opening a vault are not mistakes to undo: deleting
    // what someone just made would be a worse surprise than leaving it.
    case 'create':
    case 'vault':
    case 'undo':
      return { raison: 'irreversible', op }
  }
}

export const estRefus = (r: Reparation | Refusal): r is Refusal => 'raison' in r
