/**
 * Raccourcis VS Code transposés à l'éditeur par blocs.
 *
 * VS Code déplace des **lignes**, Milkdown manipule des **blocs** : un
 * paragraphe, un titre, une liste entière. La transposition est volontaire —
 * déplacer une ligne au milieu d'une liste n'aurait pas de sens dans un
 * document structuré.
 *
 * Toutes les commandes travaillent au premier niveau du document : c'est
 * l'échelle à laquelle un bloc se déplace sans casser son conteneur.
 */
import { keymap } from '@milkdown/prose/keymap'
import { TextSelection, type Command } from '@milkdown/prose/state'
import { $prose } from '@milkdown/utils'

/** Bornes du bloc de premier niveau contenant le curseur. */
function blocCourant(
  state: Parameters<Command>[0],
): { start: number; end: number } | null {
  const $pos = state.selection.$from
  if ($pos.depth < 1) return null
  return { start: $pos.before(1), end: $pos.after(1) }
}

/** Échange le bloc courant avec son voisin. `-1` monte, `1` descend. */
export const deplacerBloc =
  (direction: -1 | 1): Command =>
  (state, dispatch) => {
    const bornes = blocCourant(state)
    if (!bornes) return false
    const { start, end } = bornes
    const noeud = state.doc.nodeAt(start)
    if (!noeud) return false

    const voisin =
      direction < 0 ? state.doc.resolve(start).nodeBefore : state.doc.resolve(end).nodeAfter
    // Aucun voisin : on est déjà à l'extrémité, la touche doit rester inerte.
    if (!voisin) return false

    if (!dispatch) return true
    const decalage = state.selection.from - start
    const tr = state.tr.delete(start, end)
    // En descendant, la suppression a décalé toutes les positions suivantes.
    const insertion =
      direction < 0 ? start - voisin.nodeSize : end + voisin.nodeSize - (end - start)
    tr.insert(insertion, noeud)
    tr.setSelection(
      TextSelection.near(tr.doc.resolve(Math.min(insertion + decalage, tr.doc.content.size))),
    )
    dispatch(tr.scrollIntoView())
    return true
  }

/** Insère une copie du bloc courant juste en dessous. */
export const dupliquerBloc: Command = (state, dispatch) => {
  const bornes = blocCourant(state)
  if (!bornes) return false
  const noeud = state.doc.nodeAt(bornes.start)
  if (!noeud) return false
  if (!dispatch) return true
  dispatch(state.tr.insert(bornes.end, noeud.copy(noeud.content)).scrollIntoView())
  return true
}

export const supprimerBloc: Command = (state, dispatch) => {
  const bornes = blocCourant(state)
  if (!bornes) return false
  if (!dispatch) return true
  dispatch(state.tr.delete(bornes.start, bornes.end).scrollIntoView())
  return true
}

/** `Mod` est traduit en ⌘ sur macOS et en Ctrl ailleurs. */
export const raccourcisBlocs = $prose(() =>
  keymap({
    'Alt-ArrowUp': deplacerBloc(-1),
    'Alt-ArrowDown': deplacerBloc(1),
    'Shift-Alt-ArrowDown': dupliquerBloc,
    'Shift-Alt-ArrowUp': dupliquerBloc,
    'Mod-Shift-k': supprimerBloc,
  }),
)
