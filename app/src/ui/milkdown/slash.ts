/**
 * The « / » menu: typing a slash at the start of an empty paragraph reports the
 * position to the component, which then shows the insertion menu.
 *
 * Filtering works on the text typed after the slash, as in Notion.
 */
import { $prose } from '@milkdown/utils'
import { Plugin, PluginKey } from '@milkdown/prose/state'
import type { EditorView } from '@milkdown/prose/view'

export interface EtatSlash {
  /** Position of the « / » character in the document. */
  depuis: number
  /** Text typed after the slash, used to filter. */
  filtre: string
  /** Screen coordinates, used to place the menu. */
  haut: number
  gauche: number
}

export type Ecouteur = (etat: EtatSlash | null) => void

export const cleSlash = new PluginKey('personal-hub-slash')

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
          apply(tr, precedent) {
            const meta = tr.getMeta(cleSlash)
            if (meta !== undefined) return meta as number | null
            // A mapped position survives later keystrokes; deleting the « / »
            // closes the menu.
            return precedent === null ? null : tr.mapping.map(precedent)
          },
        },
        props: {
          handleTextInput(view, _de, _a, texte) {
            if (texte !== '/' || !paragrapheVide(view)) return false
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
            const filtre = view.state.doc.textBetween(depuis + 1, curseur)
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
