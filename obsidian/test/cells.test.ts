import { describe, expect, it } from 'vitest'
import { isCodeCell } from '../src/cells'

describe('isCodeCell', () => {
  it('runs a bare ts or js block, as Execute Code does', () => {
    expect(isCodeCell('js')).toBe(true)
    expect(isCodeCell('ts')).toBe(true)
    expect(isCodeCell(' JS ')).toBe(true)
  })

  it("still runs the application's `ts run`", () => {
    expect(isCodeCell('ts run')).toBe(true)
    expect(isCodeCell('js run')).toBe(true)
  })

  it('leaves any other info string as plain code', () => {
    expect(isCodeCell('ts title="exemple"')).toBe(false)
    expect(isCodeCell('')).toBe(false)
  })
})

describe('demo data', () => {
  it('only writes the paths still free, and its notes are typed for TaskNotes', async () => {
    const { missing } = await import('../src/demo')
    const { demoVault } = await import('../src/core')
    const files = demoVault(new Date('2026-11-02T12:00:00'))
    const todo = missing(files, (p) => p === 'LISEZ-MOI.md')
    expect(todo).toHaveLength(files.length - 1)
    const action = files.find((f) => f.path.startsWith('actions/'))
    expect(action?.content).toMatch(/^type: action$/m)
    expect(action?.content).toMatch(/^statut: /m)
  })
})
