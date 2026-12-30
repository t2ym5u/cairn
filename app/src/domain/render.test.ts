import { describe, expect, it } from 'vitest'
import { BlockError } from './criterion'
import { type FenceParser, splitRender, insertOutput, resolveAsset } from './render'

const fence = (info: string, corps: string) => `\`\`\`${info}\n${corps}\n\`\`\``

/** A feature's fence, as the registry hands it to the renderer. */
const upper: FenceParser = {
  id: 'upper',
  claims: (info) => info === 'upper',
  parse: (_info, source) => {
    if (source.includes('!')) throw new BlockError('pas de « ! »')
    return source.trim().toUpperCase()
  },
}

describe('splitRender', () => {
  it('leaves ordinary fences to the Markdown renderer', () => {
    const s = splitRender(fence('ts', 'const a = 1'), undefined, [upper])
    expect(s).toHaveLength(1)
    expect(s[0].genre).toBe('markdown')
  })

  it('hands a claimed fence to its feature, and keeps what surrounds it', () => {
    const content = ['Avant', fence('upper', 'abc'), 'Après'].join('\n\n')
    const s = splitRender(content, undefined, [upper])
    expect(s.map((x) => x.genre)).toEqual(['markdown', 'fence', 'markdown'])
    expect(s[1]).toMatchObject({ genre: 'fence', feature: 'upper', data: 'ABC' })
  })

  it('renders a fence as code when no feature claims it — one switched off', () => {
    const s = splitRender(fence('upper', 'abc'))
    expect(s).toHaveLength(1)
    expect(s[0].genre === 'markdown' && s[0].html).toContain('<code')
  })

  it("shows a feature's refusal inside the note, without breaking the render", () => {
    const s = splitRender(`${fence('upper', 'a!')}\n\nsuite`, undefined, [upper])
    expect(s.map((x) => x.genre)).toEqual(['erreur', 'markdown'])
    expect(s[0].genre === 'erreur' && s[0].message).toBe('pas de « ! »')
  })

  it('does not swallow a neighbouring fence', () => {
    const content = [fence('upper', 'a'), 'Texte.', fence('js', 'x')].join('\n\n')
    expect(splitRender(content, undefined, [upper]).map((s) => s.genre)).toEqual([
      'fence',
      'markdown',
    ])
  })
})

describe('insertOutput', () => {
  const cell = fence('ts run', 'console.log(1)')

  it('inserts the output right after the cell', () => {
    const r = insertOutput(cell, cell.length, '1')
    expect(r).toContain('```sortie\n1\n```')
    expect(r.indexOf('```sortie')).toBeGreaterThan(r.indexOf('console.log'))
  })

  it('replaces a previous output instead of stacking them', () => {
    const withIt = insertOutput(cell, cell.length, 'ancien')
    const after = insertOutput(withIt, cell.length, 'nouveau')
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

  it('normalises superfluous slashes', () => {
    expect(html('![a](./images/a.png)', 'asset://localhost/coffre/')).toContain(
      'src="asset://localhost/coffre/images/a.png"',
    )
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

  it('without a base, touches nothing — the mock adapter has none', () => {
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

  it('carries each task’s source line', () => {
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

  it('leaves an ordinary quote untouched', () => {
    const out = html('> une citation')
    expect(out).toContain('<blockquote>')
    expect(out).not.toContain('encadre')
  })
})
