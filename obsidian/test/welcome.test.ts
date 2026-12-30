import { describe, expect, it } from 'vitest'
import { PLUGIN_MESSAGES } from '../src/i18n'
import { DEFAULTS } from '../src/settings'
import { type Probe, checks } from '../src/welcome'

const everything: Probe = {
  program: () => true,
  file: () => true,
  blackHole: () => true,
  ollama: async () => true,
  claudeKey: async () => false,
  plugin: () => true,
}

describe('checks', () => {
  it('is satisfied by one extraction engine out of two', async () => {
    const list = await checks(everything, DEFAULTS)
    expect(list.every((c) => c.ok)).toBe(true)
  })

  it('names what is missing, and only flags what is not optional', async () => {
    const list = await checks(
      { ...everything, program: (p) => p !== 'deno', blackHole: () => false },
      DEFAULTS,
    )
    expect(list.filter((c) => !c.ok).map((c) => [c.id, !!c.optional])).toEqual([
      ['deno', false],
      ['blackhole', true],
    ])
  })

  it('asks for sherpa only once diarisation is on', async () => {
    const off = await checks(everything, DEFAULTS)
    const on = await checks(
      { ...everything, file: () => false },
      { ...DEFAULTS, diarisation: true },
    )
    expect(off.some((c) => c.id.startsWith('sherpa'))).toBe(false)
    expect(on.find((c) => c.id === 'sherpaModels')?.ok).toBe(false)
  })

  it('has a label and a fix for every check, in both languages', async () => {
    const all = await checks(everything, { ...DEFAULTS, diarisation: true })
    for (const messages of Object.values(PLUGIN_MESSAGES)) {
      for (const c of all) {
        expect(messages[`cairn.check.${c.id}`], c.id).toBeDefined()
        expect(messages[`cairn.check.${c.id}.fix`], c.id).toBeDefined()
      }
    }
  })
})
