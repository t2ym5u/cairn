/** @vitest-environment jsdom */
import { defaultValueCtx, Editor, editorViewCtx, rootCtx } from '@milkdown/core'
import { commonmark } from '@milkdown/preset-commonmark'
import { gfm } from '@milkdown/preset-gfm'
import { TextSelection, type Command } from '@milkdown/prose/state'
import { getMarkdown } from '@milkdown/utils'
import { describe, expect, it } from 'vitest'
import { deplacerBloc, dupliquerBloc, supprimerBloc } from './block-commands'
import { fidelite } from './fidelity'

const SOURCE = ['Premier', '', 'Deuxième', '', 'Troisième'].join('\n')

/** Mounts an editor, puts the caret in the nth block, runs the command. */
async function executer(commande: Command, block: number): Promise<string> {
  const root = document.createElement('div')
  document.body.appendChild(root)
  const editeur = await Editor.make()
    .config((ctx) => {
      ctx.set(rootCtx, root)
      ctx.set(defaultValueCtx, SOURCE)
    })
    .use(commonmark)
    .use(gfm)
    .use(fidelite)
    .create()

  editeur.action((ctx) => {
    const view = ctx.get(editorViewCtx)
    let pos = 0
    view.state.doc.forEach((_noeud, decalage, index) => {
      if (index === block) pos = decalage + 1
    })
    view.dispatch(
      view.state.tr.setSelection(TextSelection.near(view.state.doc.resolve(pos))),
    )
    commande(view.state, view.dispatch, view)
  })

  const output = editeur.action(getMarkdown())
  await editeur.destroy()
  return output
}

const blocks = (md: string) =>
  md
    .trim()
    .split(/\n{2,}/)
    .map((b) => b.trim())

describe('deplacerBloc', () => {
  it('échange le bloc courant avec celui du dessus', async () => {
    expect(blocks(await executer(deplacerBloc(-1), 1))).toEqual([
      'Deuxième',
      'Premier',
      'Troisième',
    ])
  }, 30_000)

  it('échange le bloc courant avec celui du dessous', async () => {
    expect(blocks(await executer(deplacerBloc(1), 1))).toEqual([
      'Premier',
      'Troisième',
      'Deuxième',
    ])
  }, 30_000)

  it('reste inerte au sommet du document', async () => {
    // Without this guard the key would swallow the event and do nothing.
    expect(blocks(await executer(deplacerBloc(-1), 0))).toEqual([
      'Premier',
      'Deuxième',
      'Troisième',
    ])
  }, 30_000)

  it('reste inerte au pied du document', async () => {
    expect(blocks(await executer(deplacerBloc(1), 2))).toEqual([
      'Premier',
      'Deuxième',
      'Troisième',
    ])
  }, 30_000)
})

describe('dupliquerBloc', () => {
  it('insère la copie juste en dessous', async () => {
    expect(blocks(await executer(dupliquerBloc, 1))).toEqual([
      'Premier',
      'Deuxième',
      'Deuxième',
      'Troisième',
    ])
  }, 30_000)
})

describe('supprimerBloc', () => {
  it('retire le bloc courant', async () => {
    expect(blocks(await executer(supprimerBloc, 1))).toEqual(['Premier', 'Troisième'])
  }, 30_000)
})
