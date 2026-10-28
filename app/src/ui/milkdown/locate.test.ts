/**
 * @vitest-environment jsdom
 *
 * Built on a real Milkdown document, like `milkdown.test.ts` and for the same
 * reason: what matters is what the shipped editor holds, and a hand-made
 * ProseMirror document would prove nothing about the wikilink node.
 */
import { defaultValueCtx, Editor, editorViewCtx, rootCtx } from '@milkdown/core'
import { commonmark } from '@milkdown/preset-commonmark'
import { gfm } from '@milkdown/preset-gfm'
import type { Node } from '@milkdown/prose/model'
import { beforeAll, describe, expect, it } from 'vitest'
import { findAnchor } from './locate'
import { roundTripPlugins } from './plugins'

const SOURCE = [
  '# Notes',
  '',
  'Un lien [[projets/absent]] et un autre [[notes/x|alias]].',
  '',
  '## Notes',
  '',
  'du texte',
  '',
].join('\n')

let doc: Node

beforeAll(async () => {
  const root = document.createElement('div')
  document.body.appendChild(root)
  const editor = await Editor.make()
    .config((ctx) => {
      ctx.set(rootCtx, root)
      ctx.set(defaultValueCtx, SOURCE)
    })
    .use(commonmark)
    .use(gfm)
    .use(roundTripPlugins)
    .create()
  doc = editor.action((ctx) => ctx.get(editorViewCtx).state.doc)
}, 30_000)

const textAt = (hit: { from: number; to: number }) => doc.textBetween(hit.from, hit.to)

describe('findAnchor', () => {
  it('finds a wikilink by its target, brackets or no brackets', () => {
    const hit = findAnchor(doc, { kind: 'link', target: 'projets/absent' })!
    expect(hit.atom).toBe(true)
    expect(doc.nodeAt(hit.from)?.type.name).toBe('wikilink')
    expect(doc.nodeAt(hit.from)?.attrs.target).toBe('projets/absent')
  })

  it('finds the link behind an alias, which is what the note points at', () => {
    const hit = findAnchor(doc, { kind: 'link', target: 'notes/x' })!
    expect(doc.nodeAt(hit.from)?.attrs.alias).toBe('alias')
  })

  it('returns nothing for a target the note does not carry', () => {
    expect(findAnchor(doc, { kind: 'link', target: 'nulle/part' })).toBeNull()
  })

  it('counts the headings, so a duplicate lands on the second one', () => {
    const first = findAnchor(doc, { kind: 'heading', text: 'Notes', nth: 0 })!
    const second = findAnchor(doc, { kind: 'heading', text: 'Notes', nth: 1 })!
    expect(textAt(first)).toBe('Notes')
    expect(textAt(second)).toBe('Notes')
    expect(second.from).toBeGreaterThan(first.from)
    expect(second.atom).toBe(false)
  })

  it('matches a heading the way the linter counts it, case aside', () => {
    expect(findAnchor(doc, { kind: 'heading', text: 'notes', nth: 1 })).not.toBeNull()
  })

  it('has nothing to find for an anchorless diagnostic', () => {
    expect(findAnchor(doc, { kind: 'none' })).toBeNull()
  })
})
