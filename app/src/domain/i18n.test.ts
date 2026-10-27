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
  it('follows the system when asked to', () => {
    expect(resolveLocale('systemDark', 'en-US')).toBe('en')
    expect(resolveLocale('systemDark', 'fr-CA')).toBe('fr')
  })

  it('falls back on French for a language not shipped', () => {
    expect(resolveLocale('systemDark', 'de-DE')).toBe('fr')
    expect(resolveLocale('systemDark', undefined)).toBe('fr')
  })

  it('respecte un choix explicite', () => {
    expect(resolveLocale('en', 'fr-FR')).toBe('en')
  })
})

describe('pluriel', () => {
  /**
   * The reason this module exists: the two languages disagree about zero.
   * « 0 note » in French, “0 notes” in English.
   */
  it('treats zero as singular in French, plural in English', () => {
    expect(pluriel(['note', 'notes'], 0, 'fr')).toBe('note')
    expect(pluriel(['note', 'notes'], 0, 'en')).toBe('notes')
  })

  it('agrees the same way beyond that', () => {
    for (const l of ['fr', 'en'] as const) {
      expect(pluriel(['note', 'notes'], 1, l)).toBe('note')
      expect(pluriel(['note', 'notes'], 2, l)).toBe('notes')
      expect(pluriel(['note', 'notes'], 17, l)).toBe('notes')
    }
  })
})

describe('interpolate', () => {
  it('substitutes known parameters and leaves the others alone', () => {
    expect(interpolate('{a} et {b}', { a: 'un' })).toBe('un et {b}')
    expect(interpolate('{n} sur {total}', { n: 3, total: 10 })).toBe('3 sur 10')
  })
})

describe('translate', () => {
  it('takes the requested language', () => {
    expect(translate(EN, FR, 'en', 'bonjour')).toBe('Hello')
  })

  it('falls back on the reference catalogue for an untranslated key', () => {
    expect(translate(EN, FR, 'en', 'seulFr')).toBe('propre au français')
  })

  it('returns the key for an unknown key — a hole must be visible', () => {
    expect(translate(EN, FR, 'en', 'inexistante')).toBe('inexistante')
  })

  it('agrees and interpolates in the same message', () => {
    expect(translate(FR, FR, 'fr', 'notes', { n: 1 })).toBe('1 note')
    expect(translate(EN, FR, 'en', 'notes', { n: 0 })).toBe('0 notes')
  })
})

describe('translator', () => {
  it('returns a t() ready to hand to the components', () => {
    const t = translator(EN, FR, 'en')
    expect(t('bonjour')).toBe('Hello')
    expect(t('notes', { n: 3 })).toBe('3 notes')
  })
})

describe('formatDate', () => {
  it('follows the interface language', () => {
    const options = { weekday: 'long', day: 'numeric', month: 'long' } as const
    expect(formatDate('2026-10-21', 'fr', options)).toMatch(/mercredi/)
    expect(formatDate('2026-10-21', 'en', options)).toMatch(/Wednesday/)
  })

  it('reads the day at noon: no time zone can shift it', () => {
    expect(formatDate('2026-01-01', 'en', { day: 'numeric' })).toBe('1')
    expect(formatDate('2026-12-31', 'en', { day: 'numeric' })).toBe('31')
  })
})
