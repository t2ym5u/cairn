import { describe, expect, it } from 'vitest'
import {
  formaterDate,
  interpoler,
  pluriel,
  resoudreLocale,
  traducteur,
  traduire,
} from './i18n'

const FR = {
  bonjour: 'Bonjour',
  notes: '{n} note | {n} notes',
  seulFr: 'propre au français',
}
const EN = { bonjour: 'Hello', notes: '{n} note | {n} notes' }

describe('resoudreLocale', () => {
  it('suit le système quand on le lui demande', () => {
    expect(resoudreLocale('systeme', 'en-US')).toBe('en')
    expect(resoudreLocale('systeme', 'fr-CA')).toBe('fr')
  })

  it('retombe sur le français pour une langue non livrée', () => {
    expect(resoudreLocale('systeme', 'de-DE')).toBe('fr')
    expect(resoudreLocale('systeme', undefined)).toBe('fr')
  })

  it('respecte un choix explicite', () => {
    expect(resoudreLocale('en', 'fr-FR')).toBe('en')
  })
})

describe('pluriel', () => {
  /**
   * La raison d'être du module : les deux langues ne sont pas d'accord sur
   * zéro. « 0 note » en français, “0 notes” en anglais.
   */
  it('traite zéro au singulier en français, au pluriel en anglais', () => {
    expect(pluriel(['note', 'notes'], 0, 'fr')).toBe('note')
    expect(pluriel(['note', 'notes'], 0, 'en')).toBe('notes')
  })

  it('s’accorde pareil au-delà', () => {
    for (const l of ['fr', 'en'] as const) {
      expect(pluriel(['note', 'notes'], 1, l)).toBe('note')
      expect(pluriel(['note', 'notes'], 2, l)).toBe('notes')
      expect(pluriel(['note', 'notes'], 17, l)).toBe('notes')
    }
  })
})

describe('interpoler', () => {
  it('substitue les paramètres connus et laisse les autres en l’état', () => {
    expect(interpoler('{a} et {b}', { a: 'un' })).toBe('un et {b}')
    expect(interpoler('{n} sur {total}', { n: 3, total: 10 })).toBe('3 sur 10')
  })
})

describe('traduire', () => {
  it('prend la langue demandée', () => {
    expect(traduire(EN, FR, 'en', 'bonjour')).toBe('Hello')
  })

  it('retombe sur le catalogue de référence pour une clé non traduite', () => {
    expect(traduire(EN, FR, 'en', 'seulFr')).toBe('propre au français')
  })

  it('rend la clé pour une clé inconnue — un trou doit se voir', () => {
    expect(traduire(EN, FR, 'en', 'inexistante')).toBe('inexistante')
  })

  it('accorde et interpole dans le même message', () => {
    expect(traduire(FR, FR, 'fr', 'notes', { n: 1 })).toBe('1 note')
    expect(traduire(EN, FR, 'en', 'notes', { n: 0 })).toBe('0 notes')
  })
})

describe('traducteur', () => {
  it('rend un t() prêt à passer aux composants', () => {
    const t = traducteur(EN, FR, 'en')
    expect(t('bonjour')).toBe('Hello')
    expect(t('notes', { n: 3 })).toBe('3 notes')
  })
})

describe('formaterDate', () => {
  it('suit la langue de l’interface', () => {
    const options = { weekday: 'long', day: 'numeric', month: 'long' } as const
    expect(formaterDate('2026-10-21', 'fr', options)).toMatch(/mercredi/)
    expect(formaterDate('2026-10-21', 'en', options)).toMatch(/Wednesday/)
  })

  it('lit le jour à midi : aucun fuseau ne peut le décaler', () => {
    expect(formaterDate('2026-01-01', 'en', { day: 'numeric' })).toBe('1')
    expect(formaterDate('2026-12-31', 'en', { day: 'numeric' })).toBe('31')
  })
})
