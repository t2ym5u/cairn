import { describe, expect, it } from 'vitest'
import { calloutCss, DEFAULT_CALLOUTS, resolveCallouts } from './callouts'

describe('resolveCallouts', () => {
  it('livre les types de base', () => {
    expect(resolveCallouts().map((e) => e.type)).toContain('attention')
    expect(resolveCallouts()).toHaveLength(DEFAULT_CALLOUTS.length)
  })

  /**
   * Redefining `attention` must **change** `attention`, not create a second
   * type that could never win.
   */
  it('lets the user override a shipped type', () => {
    const out = resolveCallouts([{ type: 'attention', couleur: '#f0f', icone: '!' }])
    expect(out).toHaveLength(DEFAULT_CALLOUTS.length)
    expect(out.find((e) => e.type === 'attention')!.couleur).toBe('#f0f')
  })

  it('adds a type of their own', () => {
    const out = resolveCallouts([{ type: 'rituel', couleur: '#0a0', icone: '☕' }])
    expect(out).toHaveLength(DEFAULT_CALLOUTS.length + 1)
  })

  it('normalises case and drops what would not fit in a selector', () => {
    const out = resolveCallouts([
      { type: '  RITUEL ', couleur: '#0a0', icone: '☕' },
      { type: 'avec espace', couleur: '#0a0', icone: '' },
      { type: '3chiffres', couleur: '#0a0', icone: '' },
    ])
    expect(out.map((e) => e.type)).toContain('rituel')
    expect(out.map((e) => e.type)).not.toContain('avec espace')
    expect(out.map((e) => e.type)).not.toContain('3chiffres')
  })
})

describe('calloutCss', () => {
  it('returns one rule per type, plus the shared frame', () => {
    const css = calloutCss(resolveCallouts())
    expect(css).toContain('.prose-note blockquote.encadre{')
    expect(css).toContain('.prose-note blockquote.encadre-attention{')
  })

  it('carries the type’s colour and icon', () => {
    const css = calloutCss([{ type: 'rituel', couleur: '#0a0', icone: '☕' }])
    expect(css).toContain('--encadre-couleur:#0a0')
    expect(css).toContain('--encadre-icone:"☕"')
  })

  /** A value coming from the settings must not be able to escape its declaration. */
  it('neutralises anything that would escape the rule', () => {
    const css = calloutCss([{ type: 'x', couleur: 'red}body{display:none', icone: '"' }])
    expect(css).not.toContain('body{display:none')
    expect(css.match(/\{/g)!.length).toBe(css.match(/\}/g)!.length)
  })
})
