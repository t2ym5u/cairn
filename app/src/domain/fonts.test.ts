import { describe, expect, it } from 'vitest'
import { CHOIX, quoteFamily, CUSTOM, stackOf } from './fonts'

describe('quoteFamily', () => {
  it("laisse un nom d'un seul mot sans guillemets", () => {
    expect(quoteFamily('Menlo')).toBe('Menlo')
  })

  it('met entre guillemets un nom à plusieurs mots', () => {
    expect(quoteFamily('Berkeley Mono')).toBe('"Berkeley Mono"')
  })

  it("neutralise une tentative d'injection CSS", () => {
    // Without this scrubbing, a typed name could close the declaration and open
    // another one.
    expect(quoteFamily('a; color: red')).toBe('"a color red"')
    expect(quoteFamily('x"}')).toBe('x')
    expect(quoteFamily('url(evil.css)')).toBe('"urlevil.css"')
  })

  it('accepte les accents : un nom de police peut en porter', () => {
    expect(quoteFamily('Époque')).toBe('Époque')
  })

  it('refuse une saisie vide ou démesurée', () => {
    expect(quoteFamily('   ')).toBeNull()
    expect(quoteFamily('a'.repeat(100))).toBeNull()
  })
})

describe('stackOf', () => {
  it('rend la pile du choix demandé', () => {
    expect(stackOf('code', 'menlo')).toContain('Menlo')
  })

  it('retombe sur le premier choix si la clé est inconnue', () => {
    expect(stackOf('interface', 'inexistante')).toBe(CHOIX.interface[0].pile)
  })

  it('compose une pile avec la police personnalisée et son repli', () => {
    const p = stackOf('code', CUSTOM, 'Berkeley Mono')
    expect(p.startsWith('"Berkeley Mono",')).toBe(true)
    expect(p).toContain('monospace')
  })

  it('retombe sur le défaut si le nom personnalisé est irrecevable', () => {
    expect(stackOf('notes', CUSTOM, '  ')).toBe(CHOIX.notes[0].pile)
  })

  it('ne propose une serif que pour les notes', () => {
    const serif = (r: 'interface' | 'notes') => CHOIX[r].some((p) => p.key === 'charter')
    expect(serif('notes')).toBe(true)
    expect(serif('interface')).toBe(false)
  })
})
