import { describe, expect, it } from 'vitest'
import { calloutCss, DEFAULT_CALLOUTS, resolveCallouts } from './callouts'

describe('resolveCallouts', () => {
  it('livre les types de base', () => {
    expect(resolveCallouts().map((e) => e.type)).toContain('attention')
    expect(resolveCallouts()).toHaveLength(DEFAULT_CALLOUTS.length)
  })

  /**
   * Redéfinir `attention` doit **changer** `attention`, pas créer un second
   * type qui ne gagnerait jamais.
   */
  it('laisse l’utilisateur écraser un type livré', () => {
    const out = resolveCallouts([{ type: 'attention', couleur: '#f0f', icone: '!' }])
    expect(out).toHaveLength(DEFAULT_CALLOUTS.length)
    expect(out.find((e) => e.type === 'attention')!.couleur).toBe('#f0f')
  })

  it('ajoute un type inédit', () => {
    const out = resolveCallouts([{ type: 'rituel', couleur: '#0a0', icone: '☕' }])
    expect(out).toHaveLength(DEFAULT_CALLOUTS.length + 1)
  })

  it('normalise la casse et écarte ce qui ne tiendrait pas dans un sélecteur', () => {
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
  it('rend une règle par type, et le cadre commun', () => {
    const css = calloutCss(resolveCallouts())
    expect(css).toContain('.prose-note blockquote.encadre{')
    expect(css).toContain('.prose-note blockquote.encadre-attention{')
  })

  it('porte la couleur et l’icône du type', () => {
    const css = calloutCss([{ type: 'rituel', couleur: '#0a0', icone: '☕' }])
    expect(css).toContain('--encadre-couleur:#0a0')
    expect(css).toContain('--encadre-icone:"☕"')
  })

  /** Une valeur venue des réglages ne doit pas pouvoir sortir de sa déclaration. */
  it('neutralise ce qui s’échapperait de la règle', () => {
    const css = calloutCss([
      { type: 'x', couleur: 'red}body{display:none', icone: '"' },
    ])
    expect(css).not.toContain('body{display:none')
    expect(css.match(/\{/g)!.length).toBe(css.match(/\}/g)!.length)
  })
})
