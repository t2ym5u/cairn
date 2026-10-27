/** @vitest-environment jsdom */
import { defaultValueCtx, Editor, editorViewCtx, rootCtx } from '@milkdown/core'
import { commonmark } from '@milkdown/preset-commonmark'
import { gfm } from '@milkdown/preset-gfm'
import { TextSelection, type Command } from '@milkdown/prose/state'
import { getMarkdown } from '@milkdown/utils'
import { describe, expect, it } from 'vitest'
import { moveBlock, duplicateBlock, deleteBlock } from './block-commands'
import { fidelity } from './fidelity'

const SOURCE = ['Premier', '', 'Deuxième', '', 'Troisième'].join('\n')

/** Mounts an editor, puts the caret in the nth block, runs the command. */
async function run(commande: Command, block: number): Promise<string> {
  const root = document.createElement('div')
  document.body.appendChild(root)
  const editeur = await Editor.make()
    .config((ctx) => {
      ctx.set(rootCtx, root)
      ctx.set(defaultValueCtx, SOURCE)
    })
    .use(commonmark)
    .use(gfm)
    .use(fidelity)
    .create()

  editeur.action((ctx) => {
    const view = ctx.get(editorViewCtx)
    let pos = 0
    view.state.doc.forEach((_noeud, offsetBy, index) => {
      if (index === block) pos = offsetBy + 1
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

describe('moveBlock', () => {
  it('swaps the current block with the one above', async () => {
    expect(blocks(await run(moveBlock(-1), 1))).toEqual([
      'Deuxième',
      'Premier',
      'Troisième',
    ])
  }, 30_000)

  it('swaps the current block with the one below', async () => {
    expect(blocks(await run(moveBlock(1), 1))).toEqual([
      'Premier',
      'Troisième',
      'Deuxième',
    ])
  }, 30_000)

  it('stays inert at the top of the document', async () => {
    // Without this guard the key would swallow the event and do nothing.
    expect(blocks(await run(moveBlock(-1), 0))).toEqual([
      'Premier',
      'Deuxième',
      'Troisième',
    ])
  }, 30_000)

  it('stays inert at the foot of the document', async () => {
    expect(blocks(await run(moveBlock(1), 2))).toEqual([
      'Premier',
      'Deuxième',
      'Troisième',
    ])
  }, 30_000)
})

describe('duplicateBlock', () => {
  it('inserts the copy right below', async () => {
    expect(blocks(await run(duplicateBlock, 1))).toEqual([
      'Premier',
      'Deuxième',
      'Deuxième',
      'Troisième',
    ])
  }, 30_000)
})

describe('deleteBlock', () => {
  it('removes the current block', async () => {
    expect(blocks(await run(deleteBlock, 1))).toEqual(['Premier', 'Troisième'])
  }, 30_000)
})
