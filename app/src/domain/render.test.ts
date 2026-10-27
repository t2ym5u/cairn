import { describe, expect, it } from 'vitest'
import { splitRender, insertOutput, resolveAsset } from './render'

const cloture = (info: string, corps: string) => `\`\`\`${info}\n${corps}\n\`\`\``

describe('splitRender', () => {
  it('leaves ordinary fences to the Markdown renderer', () => {
    const s = splitRender(cloture('ts', 'const a = 1'))
    expect(s).toHaveLength(1)
    expect(s[0].genre).toBe('markdown')
  })

  it('extracts a hub block and a runnable cell', () => {
    const content = [
      'Avant',
      cloture('hub', 'types: [action]'),
      cloture('ts run', 'console.log(1)'),
      'Après',
    ].join('\n\n')
    expect(splitRender(content).map((s) => s.genre)).toEqual([
      'markdown',
      'hub',
      'cellule',
      'markdown',
    ])
  })

  it('recognises js as javascript', () => {
    const [s] = splitRender(cloture('js run', 'x'))
    expect(s.genre === 'cellule' && s.cell.langage).toBe('javascript')
  })

  it('parses the queries declared at the head of a cell', () => {
    const corps =
      '/* hub\nouvertes: {types: [action], statuts: [a-faire]}\n*/\nconsole.log(1)'
    const [s] = splitRender(cloture('ts run', corps))
    expect(s.genre === 'cellule' && s.cell.queries).toMatchObject({
      ouvertes: { types: ['action'], statuts: ['a-faire'] },
    })
  })

  it('flags an invalid cell query without breaking the render', () => {
    const corps = '/* hub\nmauvaise: {types: [tache]}\n*/\nx'
    const [s] = splitRender(cloture('ts run', corps))
    expect(s.genre).toBe('erreur')
  })
})

describe('insertOutput', () => {
  const cell = cloture('ts run', 'console.log(1)')

  it('inserts the output right after the cell', () => {
    const r = insertOutput(cell, cell.length, '1')
    expect(r).toContain('```sortie\n1\n```')
    expect(r.indexOf('```sortie')).toBeGreaterThan(r.indexOf('console.log'))
  })

  it("replaces a previous output instead of stacking them", () => {
    const avec = insertOutput(cell, cell.length, 'ancien')
    const after = insertOutput(avec, cell.length, 'nouveau')
    expect(after).toContain('nouveau')
    expect(after).not.toContain('ancien')
    expect(after.match(/```sortie/g)).toHaveLength(1)
  })

  it('preserves the content that follows', () => {
    const content = `${cell}\n\nTexte après.`
    const r = insertOutput(content, cell.length, 'ok')
    expect(r).toContain('Texte après.')
  })
})

describe('images relatives', () => {
  const html = (md: string, base?: string) => {
    const [s] = splitRender(md, base)
    return s.genre === 'markdown' ? s.html : ''
  }

  it('prefixes a relative path with the vault base', () => {
    expect(html('![a](images/a.png)', 'asset://localhost/coffre')).toContain(
      'src="asset://localhost/coffre/images/a.png"',
    )
  })

  it('leaves absolute URLs and embedded data untouched', () => {
    const base = 'asset://localhost/coffre'
    expect(html('![a](https://exemple.fr/a.png)', base)).toContain(
      'https://exemple.fr/a.png',
    )
    expect(html('![a](data:image/png;base64,AAA)', base)).toContain('data:image/png')
  })

  it('touches nothing without a base', () => {
    expect(html('![a](images/a.png)')).toContain('src="images/a.png"')
  })

  it('normalise les barres obliques superflues', () => {
    expect(html('![a](./images/a.png)', 'asset://localhost/coffre/')).toContain(
      'src="asset://localhost/coffre/images/a.png"',
    )
  })
})

describe('mermaid fences', () => {
  it('extracts a diagram as its own segment', () => {
    const s = splitRender(cloture('mermaid', 'flowchart LR\n  A --> B'))
    expect(s).toHaveLength(1)
    expect(s[0].genre).toBe('mermaid')
    expect(s[0].genre === 'mermaid' && s[0].source).toContain('flowchart LR')
  })

  it("recognises the case of the fence info", () => {
    expect(splitRender(cloture('Mermaid', 'graph TD'))[0].genre).toBe('mermaid')
  })

  it("does not swallow a neighbouring fence", () => {
    const content = [cloture('mermaid', 'graph TD'), 'Texte.', cloture('js', 'x')].join(
      '\n\n',
    )
    expect(splitRender(content).map((s) => s.genre)).toEqual(['mermaid', 'markdown'])
  })
})

describe('resolveAsset', () => {
  it('prefixes a relative path with the vault base', () => {
    expect(resolveAsset('_fichiers/a.png', 'asset://x/coffre')).toBe(
      'asset://x/coffre/_fichiers/a.png',
    )
    expect(resolveAsset('./_fichiers/a.png', 'asset://x/coffre/')).toBe(
      'asset://x/coffre/_fichiers/a.png',
    )
  })

  it('leaves absolute URLs and embedded data untouched', () => {
    for (const src of ['https://x/a.png', '//x/a.png', 'data:image/png;base64,AA']) {
      expect(resolveAsset(src, 'asset://x/coffre')).toBe(src)
    }
  })

  it("without a base, touches nothing — the mock adapter has none", () => {
    expect(resolveAsset('_fichiers/a.png')).toBe('_fichiers/a.png')
  })
})

describe('the checkboxes', () => {
  const html = (md: string) =>
    splitRender(md)
      .filter((s): s is { genre: 'markdown'; html: string } => s.genre === 'markdown')
      .map((s) => s.html)
      .join('')

  it('renders a real box, not brackets', () => {
    const out = html('- [ ] écrire\n- [x] relire')
    expect(out).toContain('type="checkbox"')
    expect(out).not.toContain('[ ]')
    expect(out).not.toContain('[x]')
  })

  it('porte la ligne source de chaque tâche', () => {
    const out = html('du texte\n\n- [ ] une\n- [ ] deux')
    expect(out).toContain('data-ligne="2"')
    expect(out).toContain('data-ligne="3"')
  })

  it('carries the ticked state over', () => {
    expect(html('- [x] fait')).toContain('checked')
    expect(html('- [ ] à faire')).not.toContain('checked')
  })

  it('leaves the task’s text untouched', () => {
    expect(html('- [ ] relire le **contrat**')).toContain('<strong>contrat</strong>')
  })

  it('does not touch an ordinary list', () => {
    expect(html('- une liste')).not.toContain('type="checkbox"')
  })
})

describe('the <br> the block editor writes', () => {
  const html = (md: string) =>
    splitRender(md)
      .filter((s): s is { genre: 'markdown'; html: string } => s.genre === 'markdown')
      .map((s) => s.html)
      .join('')

  it('becomes a real line break, not text', () => {
    const out = html('une ligne\n\n<br />\n\nune autre')
    expect(out).toContain('<br>')
    expect(out).not.toContain('&lt;br')
  })

  it('accepts both spellings', () => {
    expect(html('a<br>b')).toContain('<br>')
    expect(html('a<br />b')).toContain('<br>')
  })

  /** The door stays shut for everything else. */
  it('does not open HTML up for all that', () => {
    const out = html('<script>alert(1)</script>\n\n<b>gras ?</b>')
    expect(out).not.toContain('<script')
    expect(out).not.toContain('<b>')
    expect(out).toContain('&lt;')
  })
})

describe('the callouts', () => {
  const html = (md: string) =>
    splitRender(md)
      .filter((s): s is { genre: 'markdown'; html: string } => s.genre === 'markdown')
      .map((s) => s.html)
      .join('')

  it('marks the quote and strips the marker from the text', () => {
    const out = html('> [!note]\n> Attention au fuseau.')
    expect(out).toContain('class="encadre encadre-note"')
    expect(out).toContain('Attention au fuseau.')
    expect(out).not.toContain('[!note]')
  })

  it('accepts the types, whatever their case', () => {
    expect(html('> [!WARNING]\n> x')).toContain('encadre-warning')
    expect(html('> [!tip]\n> x')).toContain('encadre-tip')
  })

  /** An unknown type keeps the generic style: the note belongs to the user. */
  it('does not throw away a type it does not know', () => {
    const out = html('> [!bidule]\n> x')
    expect(out).toContain('encadre encadre-bidule')
  })

  it('laisse une citation ordinaire intacte', () => {
    const out = html('> une citation')
    expect(out).toContain('<blockquote>')
    expect(out).not.toContain('encadre')
  })
})
