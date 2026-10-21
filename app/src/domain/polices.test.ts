import { describe, expect, it } from 'vitest'
import { CHOIX, citerFamille, PERSONNALISE, pileDe } from './polices'

describe('citerFamille', () => {
  it('laisse un nom d\'un seul mot sans guillemets', () => {
    expect(citerFamille('Menlo')).toBe('Menlo')
  })

  it('met entre guillemets un nom à plusieurs mots', () => {
    expect(citerFamille('Berkeley Mono')).toBe('"Berkeley Mono"')
  })

  it('neutralise une tentative d\'injection CSS', () => {
    // Sans ce nettoyage, un nom saisi pourrait fermer la déclaration et en
    // ouvrir une autre.
    expect(citerFamille('a; color: red')).toBe('"a color red"')
    expect(citerFamille('x"}')).toBe('x')
    expect(citerFamille('url(evil.css)')).toBe('"urlevil.css"')
  })

  it('accepte les accents : un nom de police peut en porter', () => {
    expect(citerFamille('Époque')).toBe('Époque')
  })

  it('refuse une saisie vide ou démesurée', () => {
    expect(citerFamille('   ')).toBeNull()
    expect(citerFamille('a'.repeat(100))).toBeNull()
  })
})

describe('pileDe', () => {
  it('rend la pile du choix demandé', () => {
    expect(pileDe('code', 'menlo')).toContain('Menlo')
  })

  it('retombe sur le premier choix si la clé est inconnue', () => {
    expect(pileDe('interface', 'inexistante')).toBe(CHOIX.interface[0].pile)
  })

  it('compose une pile avec la police personnalisée et son repli', () => {
    const p = pileDe('code', PERSONNALISE, 'Berkeley Mono')
    expect(p.startsWith('"Berkeley Mono",')).toBe(true)
    expect(p).toContain('monospace')
  })

  it('retombe sur le défaut si le nom personnalisé est irrecevable', () => {
    expect(pileDe('notes', PERSONNALISE, '  ')).toBe(CHOIX.notes[0].pile)
  })

  it('ne propose une serif que pour les notes', () => {
    const serif = (r: 'interface' | 'notes') => CHOIX[r].some((p) => p.cle === 'charter')
    expect(serif('notes')).toBe(true)
    expect(serif('interface')).toBe(false)
  })
})
