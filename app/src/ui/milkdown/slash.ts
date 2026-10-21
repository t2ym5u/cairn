/**
 * Menu « / » : à la frappe d'une barre oblique en début de paragraphe vide,
 * on signale la position au composant, qui affiche le menu d'insertion.
 *
 * Le filtrage se fait sur le texte tapé après la barre, comme dans Notion.
 */
import { $prose } from '@milkdown/utils'
import { Plugin, PluginKey } from '@milkdown/prose/state'
import type { EditorView } from '@milkdown/prose/view'

export interface EtatSlash {
  /** Position du caractère « / » dans le document. */
  depuis: number
  /** Texte tapé après la barre, pour filtrer. */
  filtre: string
  /** Coordonnées écran, pour positionner le menu. */
  haut: number
  gauche: number
}

export type Ecouteur = (etat: EtatSlash | null) => void

export const cleSlash = new PluginKey('personal-hub-slash')

/** Vrai si le curseur est au début d'un paragraphe vide. */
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
            // Une position mappée survit aux frappes suivantes ; une suppression
            // du « / » referme le menu.
            return precedent === null ? null : tr.mapping.map(precedent)
          },
        },
        props: {
          handleTextInput(view, _de, _a, texte) {
            if (texte !== '/' || !paragrapheVide(view)) return false
            // Le « / » n'est pas encore inséré : sa position sera celle du curseur.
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
            // Une espace met fin à la commande : c'est du texte ordinaire.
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
