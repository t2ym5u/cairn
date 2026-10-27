import { describe, expect, it } from 'vitest'
import { CHOICES, quoteFamily, CUSTOM, stackOf } from './fonts'

describe('quoteFamily', () => {
  it('leaves a one-word name unquoted', () => {
    expect(quoteFamily('Menlo')).toBe('Menlo')
  })

  it('quotes a name made of several words', () => {
    expect(quoteFamily('Berkeley Mono')).toBe('"Berkeley Mono"')
  })

  it("neutralise une tentative d'injection CSS", () => {
    // Without this scrubbing, a typed name could close the declaration and open
    // another one.
    expect(quoteFamily('a; color: red')).toBe('"a color red"')
    expect(quoteFamily('x"}')).toBe('x')
    expect(quoteFamily('url(evil.css)')).toBe('"urlevil.css"')
  })

  it('accepts accents: a font name may carry them', () => {
    expect(quoteFamily('Époque')).toBe('Époque')
  })

  it('refuses an empty or oversized entry', () => {
    expect(quoteFamily('   ')).toBeNull()
    expect(quoteFamily('a'.repeat(100))).toBeNull()
  })
})

describe('stackOf', () => {
  it('returns the stack of the requested choice', () => {
    expect(stackOf('code', 'menlo')).toContain('Menlo')
  })

  it('falls back on the first choice when the key is unknown', () => {
    expect(stackOf('interface', 'inexistante')).toBe(CHOICES.interface[0].pile)
  })

  it('composes a stack from the custom font and its fallback', () => {
    const p = stackOf('code', CUSTOM, 'Berkeley Mono')
    expect(p.startsWith('"Berkeley Mono",')).toBe(true)
    expect(p).toContain('monospace')
  })

  it('falls back on the default when the custom name is unusable', () => {
    expect(stackOf('notes', CUSTOM, '  ')).toBe(CHOICES.notes[0].pile)
  })

  it('offers a serif for notes only', () => {
    const serif = (r: 'interface' | 'notes') =>
      CHOICES[r].some((p) => p.key === 'charter')
    expect(serif('notes')).toBe(true)
    expect(serif('interface')).toBe(false)
  })
})
