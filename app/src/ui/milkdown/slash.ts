/**
 * The insertion menu, opened by typing « / » at the start of an empty
 * paragraph — or **programmatically**, by the `+` block handle.
 *
 * `depuis` means « where the text to be removed on choosing begins », not
 * « where the slash is ». Typing a slash makes it the slash's position, so
 * `/tit` is swallowed with the chosen block; opening from the handle makes it
 * the caret's, so nothing is removed. One concept, two entry points — the
 * alternative, a second menu for the handle, would drift from this one within
 * a month.
 */
import { $prose } from '@milkdown/utils'
import { Plugin, PluginKey } from '@milkdown/prose/state'
import type { EditorView } from '@milkdown/prose/view'

export interface EtatSlash {
  /** Where the text consumed by the insertion begins. */
  depuis: number
  /** Text typed after the slash, used to filter. */
  filtre: string
  /** Screen coordinates, used to place the menu. */
  haut: number
  gauche: number
}

export type Ecouteur = (etat: EtatSlash | null) => void

export const cleSlash = new PluginKey('personal-hub-slash')

/**
 * Opens the menu at the caret, with nothing to consume.
 *
 * Used by the `+` handle: it has just created an empty paragraph, and the
 * menu is what turns « a new line » into « choose what to put here ».
 */
export function ouvrirMenu(view: EditorView): void {
  view.dispatch(view.state.tr.setMeta(cleSlash, view.state.selection.from))
  view.focus()
}

/** True when the caret sits at the start of an empty paragraph. */
function paragrapheVide(view: EditorView): boolean {
  const { $from, empty } = view.state.selection
  return (
    empty && $from.parent.type.name === 'paragraph' && $from.parent.content.size === 0
  )
}

export const slash = (ecouteur: Ecouteur) =>
  $prose(
    () =>
      new Plugin({
        key: cleSlash,
        state: {
          init: () => null as number | null,
          apply(tr, previous) {
            const meta = tr.getMeta(cleSlash)
            if (meta !== undefined) return meta as number | null
            // A mapped position survives later keystrokes; deleting the « / »
            // closes the menu.
            return previous === null ? null : tr.mapping.map(previous)
          },
        },
        props: {
          handleTextInput(view, _de, _a, text) {
            if (text !== '/' || !paragrapheVide(view)) return false
            // The « / » is not inserted yet: its position will be the caret's.
            const depuis = view.state.selection.from
            queueMicrotask(() => {
              view.dispatch(view.state.tr.setMeta(cleSlash, depuis))
            })
            return false
          },
          handleKeyDown(view: EditorView, evenement: KeyboardEvent) {
            if (evenement.key !== 'Escape') return false
            if (cleSlash.getState(view.state) === null) return false
            view.dispatch(view.state.tr.setMeta(cleSlash, null))
            return true
          },
        },
        view: () => ({
          update(view) {
            const depuis = cleSlash.getState(view.state) as number | null
            if (depuis === null) {
              ecouteur(null)
              return
            }
            const curseur = view.state.selection.from
            if (curseur < depuis) {
              view.dispatch(view.state.tr.setMeta(cleSlash, null))
              return
            }
            // The leading slash, when there is one, is not part of the filter.
            const filtre = view.state.doc
              .textBetween(depuis, curseur)
              .replace(/^\//, '')
            // A space ends the command: it is ordinary text from there on.
            if (filtre.includes(' ')) {
              view.dispatch(view.state.tr.setMeta(cleSlash, null))
              return
            }
            const coords = view.coordsAtPos(depuis)
            ecouteur({ depuis, filtre, haut: coords.bottom, gauche: coords.left })
          },
          destroy: () => ecouteur(null),
        }),
      }),
  )
