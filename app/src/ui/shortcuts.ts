/**
 * Raccourcis d'édition calqués sur Visual Studio Code, pour CodeMirror.
 *
 * `Mod` désigne ⌘ sur macOS et Ctrl ailleurs : CodeMirror fait la traduction,
 * inutile de distinguer les plateformes ici.
 */
import {
  copyLineDown,
  copyLineUp,
  deleteLine,
  indentLess,
  indentMore,
  insertBlankLine,
  moveLineDown,
  moveLineUp,
  selectLine,
  toggleComment,
} from '@codemirror/commands'
import { searchKeymap, selectNextOccurrence } from '@codemirror/search'
import { keymap, type KeyBinding } from '@codemirror/view'

/** Les liaisons propres à VS Code, par-dessus le clavier par défaut. */
export const LIAISONS_VSCODE: KeyBinding[] = [
  { key: 'Alt-ArrowUp', run: moveLineUp, preventDefault: true },
  { key: 'Alt-ArrowDown', run: moveLineDown, preventDefault: true },
  { key: 'Shift-Alt-ArrowUp', run: copyLineUp, preventDefault: true },
  { key: 'Shift-Alt-ArrowDown', run: copyLineDown, preventDefault: true },
  { key: 'Mod-Shift-k', run: deleteLine, preventDefault: true },
  { key: 'Mod-l', run: selectLine, preventDefault: true },
  // Sélection multiple sur les occurrences suivantes, comme ⌘D.
  { key: 'Mod-d', run: selectNextOccurrence, preventDefault: true },
  { key: 'Mod-/', run: toggleComment, preventDefault: true },
  { key: 'Mod-]', run: indentMore, preventDefault: true },
  { key: 'Mod-[', run: indentLess, preventDefault: true },
  { key: 'Mod-Enter', run: insertBlankLine, preventDefault: true },
  // Tab indente une sélection ; sur un curseur seul, la touche reste une
  // tabulation ordinaire — c'est le comportement attendu dans du Markdown.
  {
    key: 'Tab',
    run: (view) => (view.state.selection.ranges.some((r) => !r.empty) ? indentMore(view) : false),
    shift: indentLess,
  },
]

/** Extension prête à l'emploi : les liaisons VS Code plus la recherche. */
export const raccourcisVscode = () => keymap.of([...LIAISONS_VSCODE, ...searchKeymap])
