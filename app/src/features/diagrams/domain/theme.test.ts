import { describe, expect, it } from 'vitest'
import { FALLBACK, TOKEN_OF, themeVariables } from './theme'

describe('themeVariables', () => {
  it('resolves every Mermaid variable the base theme needs', () => {
    const out = themeVariables(
      (token) => `#00${token.length.toString(16).padStart(4, '0')}`,
    )
    expect(Object.keys(out).sort()).toEqual(Object.keys(TOKEN_OF).sort())
  })

  /*
   * The bug this file exists for. Handing Mermaid a CSS custom property made
   * it refuse the whole diagram: it parses these colours to derive others.
   */
  it('never passes a `var(…)` through, even when that is what the token holds', () => {
    const out = themeVariables((token) => `var(${token})`)
    for (const [name, value] of Object.entries(out)) {
      expect(value, name).not.toContain('var(')
      expect(value, name).toBe(FALLBACK[name])
    }
  })

  it('falls back rather than returning an empty colour', () => {
    const out = themeVariables(() => '   ')
    for (const [name, value] of Object.entries(out))
      expect(value, name).toBe(FALLBACK[name])
  })

  it('trims what the computed style returns', () => {
    expect(themeVariables(() => ' #123456 ').lineColor).toBe('#123456')
  })

  it('has a fallback for every variable, so no diagram is lost to a missing token', () => {
    expect(Object.keys(FALLBACK).sort()).toEqual(Object.keys(TOKEN_OF).sort())
    for (const [name, value] of Object.entries(FALLBACK)) {
      expect(value, name).toMatch(/^#[0-9a-f]{6}$/)
    }
  })
})
