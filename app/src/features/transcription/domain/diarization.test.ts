import { describe, expect, it } from 'vitest'
import {
  parseDiarization,
  attribute,
  speakers,
  speakerLabel,
  toAttributedMarkdown,
} from './diarization'

describe('parseDiarization', () => {
  it('accepts the shapes sherpa-onnx has printed over time', () => {
    const turns = parseDiarization(
      ['0.031 -- 1.743 speaker_00', '1.800 --> 4.200 speaker_01', '4.5 - 6.0 spk0'].join(
        '\n',
      ),
    )
    expect(turns.map((t) => t.speaker)).toEqual(['speaker_00', 'speaker_01', 'spk0'])
    expect(turns[0]).toEqual({ start: 0.031, end: 1.743, speaker: 'speaker_00' })
  })

  it('ignores banners and empty intervals', () => {
    expect(parseDiarization('Loading model...\n2.0 -- 2.0 speaker_00\n')).toEqual([])
  })

  it('sorts by start — attribute relies on that to stop early', () => {
    const turns = parseDiarization('5.0 -- 6.0 b\n1.0 -- 2.0 a')
    expect(turns.map((t) => t.speaker)).toEqual(['a', 'b'])
  })
})

describe('attribute', () => {
  const turns = [
    { start: 0, end: 10, speaker: 'speaker_00' },
    { start: 10, end: 20, speaker: 'speaker_01' },
  ]

  it('attributes to the majority overlap, not to whoever spoke first', () => {
    // The segment starts on 00 but belongs three quarters to 01.
    const out = attribute([{ start: 9, end: 13, text: 'à cheval' }], turns)
    expect(out[0].speaker).toBe('speaker_01')
  })

  it('leaves without a speaker what overlaps nothing', () => {
    const out = attribute([{ start: 30, end: 32, text: 'hors tours' }], turns)
    expect(out[0].speaker).toBeUndefined()
    expect(out[0].text).toBe('hors tours')
  })

  it('loses no segment', () => {
    const segments = [
      { start: 0, end: 2, text: 'un' },
      { start: 11, end: 12, text: 'deux' },
      { start: 99, end: 100, text: 'trois' },
    ]
    expect(attribute(segments, turns)).toHaveLength(3)
  })
})

describe('toAttributedMarkdown', () => {
  const segments = [
    { start: 0, end: 2, text: 'Bonjour.', speaker: 'speaker_00' },
    { start: 2, end: 4, text: 'On commence ?', speaker: 'speaker_00' },
    { start: 65, end: 67, text: 'Oui.', speaker: 'speaker_01' },
  ]

  it('merges consecutive segments of the same speaker', () => {
    const md = toAttributedMarkdown(segments)
    expect(md).toContain('**speaker_00** *[00:00]*\nBonjour. On commence ?')
    expect(md).toContain('**speaker_01** *[01:05]*\nOui.')
  })

  it('substitutes the real names when we know them', () => {
    expect(toAttributedMarkdown(segments, { speaker_00: 'Camille' })).toContain(
      '**Camille**',
    )
  })

  it('says « Inconnu » rather than inventing one', () => {
    expect(toAttributedMarkdown([{ start: 0, end: 1, text: 'x' }])).toContain(
      '**Inconnu**',
    )
  })
})

describe('speakers', () => {
  it('lists in order of appearance, without duplicates', () => {
    expect(
      speakers([
        { start: 0, end: 1, text: 'a', speaker: 'speaker_01' },
        { start: 1, end: 2, text: 'b', speaker: 'speaker_00' },
        { start: 2, end: 3, text: 'c', speaker: 'speaker_01' },
        { start: 3, end: 4, text: 'd' },
      ]),
    ).toEqual(['speaker_01', 'speaker_00'])
  })
})

describe('speakerLabel', () => {
  it('counts from 1, as a human does', () => {
    expect(speakerLabel('speaker_00')).toBe('Intervenant 1')
    expect(speakerLabel('spk3')).toBe('Intervenant 4')
    expect(speakerLabel('Camille')).toBe('Camille')
  })
})
