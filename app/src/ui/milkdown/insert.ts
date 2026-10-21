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

function build(block: Insertion['block'], schema: Schema): Node | null {
  const n = schema.nodes
  const paragraph = () => n.paragraph?.create() ?? null

  switch (block.genre) {
    case 'modele':
      // Analysé par l'appelant, qui seul dispose du contexte Milkdown.
      return null
    case 'titre':
      return n.heading?.create({ level: block.level }) ?? null
    case 'code':
      return n.code_block?.create({ language: block.langage, meta: block.meta }) ?? null
    case 'citation': {
      const p = paragraph()
      return p && n.blockquote ? n.blockquote.create(null, p) : null
    }
    case 'separateur':
      return n.hr?.create() ?? null
    case 'liste':
    case 'taches': {
      const p = paragraph()
      const item = n.list_item
      const list = block.genre === 'taches' ? n.bullet_list : block.ordonnee ? n.ordered_list : n.bullet_list
      if (!p || !item || !list) return null
      // En GFM, une case à cocher est un élément de liste porteur de `checked`.
      const attrs = block.genre === 'taches' ? { checked: false } : null
      return list.create(null, item.create(attrs, p))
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
  let remplacement: Node | Fragment | null = build(insertion.block, view.state.schema)
  if (!remplacement && insertion.block.genre === 'modele') {
    const doc = ctx.get(parserCtx)(insertion.block.markdown)
    if (!doc || !doc.content.childCount) return false
    remplacement = doc.content
  }
  if (!remplacement) return false

  const curseur = view.state.selection.from
  let tr = view.state.tr.delete(depuis, curseur)

  const $pos = tr.selection.$from
  const start = $pos.before($pos.depth)
  const end = $pos.after($pos.depth)
  tr = tr.replaceWith(start, end, remplacement)

  // Placer le curseur dans le bloc neuf plutôt qu'après lui.
  const cible = tr.doc.resolve(Math.min(start + 1, tr.doc.content.size))
  tr = tr.setSelection(TextSelection.near(cible))

  view.dispatch(tr.scrollIntoView())
  view.focus()
  return true
}
