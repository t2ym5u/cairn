import { describe, expect, it } from 'vitest'
import { type Entity, newEntity } from '../src/core'
import { makeTranslator } from '../src/i18n'
import { DEFAULTS, normalise } from '../src/settings'
import { summaryLines } from '../src/signals'

describe('normalise', () => {
  it('fills in what is missing', () => {
    expect(normalise(undefined)).toEqual(DEFAULTS)
  })
  it('drops what is out of range', () => {
    const s = normalise({ projectLimit: 0, spokenLanguage: 'français', engine: 'gpt' })
    expect(s.projectLimit).toBe(DEFAULTS.projectLimit)
    expect(s.spokenLanguage).toBe('fr')
    expect(s.engine).toBe('ollama')
  })
})

describe('summaryLines', () => {
  const t = makeTranslator()
  const projects = (n: number): Entity[] =>
    Array.from({ length: n }, (_, i) =>
      newEntity('projet', `Sujet ${i}`, [], undefined, new Date()),
    )

  it('says nothing at the limit', () => {
    expect(summaryLines(projects(5), 5, t).some((l) => l.text.includes('limite'))).toBe(
      false,
    )
  })

  it('signals past the limit, as an alert, first', () => {
    const lines = summaryLines(projects(7), 5, t)
    expect(lines[0]).toEqual({
      text: '7 sujets actifs pour une limite de 5',
      alert: true,
    })
  })

  it('translates every signal it shows', () => {
    const late = { ...newEntity('action', 'Relancer', []), due: '2020-01-01' } as Entity
    const lines = summaryLines([late], 5, t)
    expect(lines.length).toBeGreaterThan(0)
    for (const l of lines) expect(l.text).not.toMatch(/^signal\.|\{\w+\}/)
  })
})
