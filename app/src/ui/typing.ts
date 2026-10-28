/**
 * Is the caret in a field? — asked by the window's own shortcuts.
 *
 * A window-wide shortcut is bound on `window`, so it fires **after** whoever
 * had the focus — and neither CodeMirror nor ProseMirror stops the event on
 * its way up, they only call `preventDefault()`. So a key both of them claim
 * ran twice: once as editing, once as navigation.
 *
 * Four did. `Mod-[` and `Mod-]` are in `VSCODE_BINDINGS` (`shortcuts.ts`),
 * and Milkdown binds that same pair to lifting and sinking a list item — so
 * in the block editor, which is the default mode, indenting a list also
 * walked the history back. ⌘← and ⌘→ are worse, because nothing in the
 * application claims them: they are the operating system's « caret to the
 * start of the line », in every field there is, and the navigation handler
 * called `preventDefault()` on them — which cancels the native move. That
 * gesture was not shared, it was taken.
 *
 * Its own module rather than a corner of `shortcuts.ts`: that file carries
 * the CodeMirror bindings and is imported by the source editor alone, which
 * loads on demand. `App.vue` reaching into it would have pulled CodeMirror —
 * half a megabyte — into the entry bundle for one predicate.
 */

/**
 * The input types one does not type into: a tick box takes no caret, and ⌘←
 * on it means nothing worth protecting. Everything else, `type` absent
 * included, is text.
 */
const NOT_TEXT = new Set([
  'button',
  'checkbox',
  'color',
  'file',
  'image',
  'radio',
  'range',
  'reset',
  'submit',
])

/**
 * `contenteditable` is read from the ancestors, not from the target: the
 * focused element of a rich editor is the editable host, but the event is
 * raised on whichever node holds the caret — a line, a paragraph.
 */
export function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false
  if (target.tagName === 'TEXTAREA') return true
  if (target.tagName === 'INPUT') return !NOT_TEXT.has((target as HTMLInputElement).type)
  return !!target.closest('[contenteditable]:not([contenteditable="false"])')
}

/**
 * The window shortcuts that keep their meaning while one is typing.
 *
 * ⌘\\ folds the side panel and means nothing to a text field. ⌘K and ⌘O open
 * « Aller à », and neither editor claims them — which is the point: the
 * palette is most wanted from inside a note.
 */
const WHEREVER_ONE_IS = ['\\', 'k', 'o']

/** Whether a window shortcut still fires where the keystroke landed. */
export const windowShortcutApplies = (key: string, target: EventTarget | null): boolean =>
  WHEREVER_ONE_IS.includes(key) || !isTyping(target)
