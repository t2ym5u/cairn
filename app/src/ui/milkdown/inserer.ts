/**
 * Construction et insertion des blocs choisis dans le menu « / ».
 *
 * Chaque insertion remplace le paragraphe courant, barre oblique et filtre
 * compris. Les types de nœuds sont cherchés par leur nom et l'absence est
 * tolérée : un greffon retiré ne doit pas faire planter l'éditeur.
 */
import type { Ctx } from '@milkdown/ctx'
import { parserCtx } from '@milkdown/core'
import { Fragment, type Node, type Schema } from '@milkdown/prose/model'
import { TextSelection } from '@milkdown/prose/state'
import type { EditorView } from '@milkdown/prose/view'
import type { Insertion } from './insertions'

function construire(bloc: Insertion['bloc'], schema: Schema): Node | null {
  const n = schema.nodes
  const paragraphe = () => n.paragraph?.create() ?? null

  switch (bloc.genre) {
    case 'modele':
      // Analysé par l'appelant, qui seul dispose du contexte Milkdown.
      return null
    case 'titre':
      return n.heading?.create({ level: bloc.niveau }) ?? null
    case 'code':
      return n.code_block?.create({ language: bloc.langage, meta: bloc.meta }) ?? null
    case 'citation': {
      const p = paragraphe()
      return p && n.blockquote ? n.blockquote.create(null, p) : null
    }
    case 'separateur':
      return n.hr?.create() ?? null
    case 'liste':
    case 'taches': {
      const p = paragraphe()
      const item = n.list_item
      const liste = bloc.genre === 'taches' ? n.bullet_list : bloc.ordonnee ? n.ordered_list : n.bullet_list
      if (!p || !item || !liste) return null
      // En GFM, une case à cocher est un élément de liste porteur de `checked`.
      const attrs = bloc.genre === 'taches' ? { checked: false } : null
      return liste.create(null, item.create(attrs, p))
    }
  }
}

/**
 * Remplace le bloc courant par l'insertion. `depuis` pointe sur la barre oblique.
 *
 * Un modèle est analysé depuis son Markdown : il peut donc contenir plusieurs
 * blocs, des listes, des clôtures — tout ce qu'une note sait porter.
 */
export function inserer(
  ctx: Ctx,
  view: EditorView,
  insertion: Insertion,
  depuis: number,
): boolean {
  let remplacement: Node | Fragment | null = construire(insertion.bloc, view.state.schema)
  if (!remplacement && insertion.bloc.genre === 'modele') {
    const doc = ctx.get(parserCtx)(insertion.bloc.markdown)
    if (!doc || !doc.content.childCount) return false
    remplacement = doc.content
  }
  if (!remplacement) return false

  const curseur = view.state.selection.from
  let tr = view.state.tr.delete(depuis, curseur)

  const $pos = tr.selection.$from
  const start = $pos.before($pos.depth)
  const fin = $pos.after($pos.depth)
  tr = tr.replaceWith(start, fin, remplacement)

  // Placer le curseur dans le bloc neuf plutôt qu'après lui.
  const cible = tr.doc.resolve(Math.min(start + 1, tr.doc.content.size))
  tr = tr.setSelection(TextSelection.near(cible))

  view.dispatch(tr.scrollIntoView())
  view.focus()
  return true
}
