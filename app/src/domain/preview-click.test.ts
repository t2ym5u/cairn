import { describe, expect, it } from 'vitest'
import { clickIntent, leavesTheVault, type Click } from './preview-click'

const clic = (p: Partial<Click> = {}): Click => ({
  onBox: false,
  onLink: false,
  onExternal: false,
  inTask: false,
  selecting: false,
  ...p,
})

describe('clickIntent', () => {
  it('claims nothing when the click aims at nothing in particular', () => {
    expect(clickIntent(clic())).toBeNull()
  })

  it('ticks by clicking anywhere on the task’s line', () => {
    expect(clickIntent(clic({ inTask: true }))).toBe('task')
  })

  /*
   * The ordering is the whole rule: a link in a task's text must keep leading
   * somewhere, not tick the task.
   */
  it('lets the link win over the line', () => {
    expect(clickIntent(clic({ inTask: true, onLink: true }))).toBe('link')
  })

  it('lets the box win over everything else', () => {
    expect(clickIntent(clic({ onBox: true, onLink: true, inTask: true }))).toBe('box')
  })

  it('does not tick when a text selection is released', () => {
    expect(clickIntent(clic({ inTask: true, selecting: true }))).toBeNull()
  })

  /*
   * The selection only protects the line: releasing on the box itself, or on
   * a link, is still a deliberate aim.
   */
  it('does not let a selection disarm the box or the link', () => {
    expect(clickIntent(clic({ onBox: true, selecting: true }))).toBe('box')
    expect(clickIntent(clic({ onLink: true, selecting: true }))).toBe('link')
  })

  /*
   * A link leaving the vault is not a navigation: followed by the webview it
   * replaces Cairn with the web page, in the same window and with no way
   * back. It has to reach the system, so it must win over the line the way a
   * wikilink does.
   */
  it('lets a link out of the vault win over the line', () => {
    expect(clickIntent(clic({ inTask: true, onExternal: true }))).toBe('external')
    expect(clickIntent(clic({ onExternal: true, selecting: true }))).toBe('external')
  })

  it('still lets the box win over it', () => {
    expect(clickIntent(clic({ onBox: true, onExternal: true }))).toBe('box')
  })
})

describe('leavesTheVault', () => {
  it('says yes to anything carrying a scheme', () => {
    // A hub is only a hub if it reaches the applications one actually works
    // in, and those announce themselves by their scheme.
    for (const href of [
      'https://jira.example.com/browse/ORS-12',
      'http://grafana.local/d/abc',
      'mailto:marie@example.com',
      'vscode://file/Users/x/projet',
      'slack://channel?id=C123',
      'obsidian://open?vault=notes',
    ]) {
      expect({ href, out: leavesTheVault(href) }).toEqual({ href, out: true })
    }
  })

  it('says no to what the preview resolves itself', () => {
    for (const href of [
      'images/schema.png',
      '../autre/note.md',
      '#une-section',
      'asset://localhost/x.png',
      'blob:http://localhost/abc',
      'data:image/png;base64,AAA',
      '',
      undefined,
    ]) {
      expect({ href, out: leavesTheVault(href) }).toEqual({ href, out: false })
    }
  })

  /*
   * markdown-it refuses to render this one, so it should never appear. If it
   * ever did, the safe branch is the one that keeps the webview from
   * following it — which is the same branch as « hand it to the system »,
   * where no application answers.
   */
  it('treats javascript: as leaving, which is the branch that stops it', () => {
    expect(leavesTheVault('javascript:alert(1)')).toBe(true)
  })
})
