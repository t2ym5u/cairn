/**
 * Editing shortcuts modelled on Visual Studio Code, for CodeMirror.
 *
 * `Mod` means ⌘ on macOS and Ctrl elsewhere: CodeMirror does the translation,
 * so there is no need to distinguish platforms here.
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

/** The VS Code specific bindings, layered over the default keymap. */
export const LIAISONS_VSCODE: KeyBinding[] = [
  { key: 'Alt-ArrowUp', run: moveLineUp, preventDefault: true },
  { key: 'Alt-ArrowDown', run: moveLineDown, preventDefault: true },
  { key: 'Shift-Alt-ArrowUp', run: copyLineUp, preventDefault: true },
  { key: 'Shift-Alt-ArrowDown', run: copyLineDown, preventDefault: true },
  { key: 'Mod-Shift-k', run: deleteLine, preventDefault: true },
  { key: 'Mod-l', run: selectLine, preventDefault: true },
  // Multiple selection over following occurrences, as ⌘D does.
  { key: 'Mod-d', run: selectNextOccurrence, preventDefault: true },
  { key: 'Mod-/', run: toggleComment, preventDefault: true },
  { key: 'Mod-]', run: indentMore, preventDefault: true },
  { key: 'Mod-[', run: indentLess, preventDefault: true },
  { key: 'Mod-Enter', run: insertBlankLine, preventDefault: true },
  // Tab indents a selection; on a bare caret the key stays an ordinary
  // tab — which is what one expects inside Markdown.
  {
    key: 'Tab',
    run: (view) =>
      view.state.selection.ranges.some((r) => !r.empty) ? indentMore(view) : false,
    shift: indentLess,
  },
]

/** Ready-made extension: the VS Code bindings plus search. */
export const raccourcisVscode = () => keymap.of([...LIAISONS_VSCODE, ...searchKeymap])
