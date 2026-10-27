import { describe, expect, it } from 'vitest'
import {
  formatDate,
  interpolate,
  pluriel,
  resolveLocale,
  translator,
  translate,
} from './i18n'

const FR = {
  bonjour: 'Bonjour',
  notes: '{n} note | {n} notes',
  seulFr: 'propre au français',
}
const EN = { bonjour: 'Hello', notes: '{n} note | {n} notes' }

describe('resolveLocale', () => {
  it('suit le système quand on le lui demande', () => {
    expect(resolveLocale('systeme', 'en-US')).toBe('en')
    expect(resolveLocale('systeme', 'fr-CA')).toBe('fr')
  })

  it('retombe sur le français pour une langue non livrée', () => {
    expect(resolveLocale('systeme', 'de-DE')).toBe('fr')
    expect(resolveLocale('systeme', undefined)).toBe('fr')
  })

  it('respecte un choix explicite', () => {
    expect(resolveLocale('en', 'fr-FR')).toBe('en')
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

describe('interpolate', () => {
  it('substitue les paramètres connus et laisse les autres en l’état', () => {
    expect(interpolate('{a} et {b}', { a: 'un' })).toBe('un et {b}')
    expect(interpolate('{n} sur {total}', { n: 3, total: 10 })).toBe('3 sur 10')
  })
})

describe('translate', () => {
  it('prend la langue demandée', () => {
    expect(translate(EN, FR, 'en', 'bonjour')).toBe('Hello')
  })

  it('retombe sur le catalogue de référence pour une clé non traduite', () => {
    expect(translate(EN, FR, 'en', 'seulFr')).toBe('propre au français')
  })

  it('rend la clé pour une clé inconnue — un trou doit se voir', () => {
    expect(translate(EN, FR, 'en', 'inexistante')).toBe('inexistante')
  })

  it('accorde et interpole dans le même message', () => {
    expect(translate(FR, FR, 'fr', 'notes', { n: 1 })).toBe('1 note')
    expect(translate(EN, FR, 'en', 'notes', { n: 0 })).toBe('0 notes')
  })
})

describe('translator', () => {
  it('rend un t() prêt à passer aux composants', () => {
    const t = translator(EN, FR, 'en')
    expect(t('bonjour')).toBe('Hello')
    expect(t('notes', { n: 3 })).toBe('3 notes')
  })
})

describe('formatDate', () => {
  it('suit la langue de l’interface', () => {
    const options = { weekday: 'long', day: 'numeric', month: 'long' } as const
    expect(formatDate('2026-10-21', 'fr', options)).toMatch(/mercredi/)
    expect(formatDate('2026-10-21', 'en', options)).toMatch(/Wednesday/)
  })

  it('lit le jour à midi : aucun fuseau ne peut le décaler', () => {
    expect(formatDate('2026-01-01', 'en', { day: 'numeric' })).toBe('1')
    expect(formatDate('2026-12-31', 'en', { day: 'numeric' })).toBe('31')
  })
})
