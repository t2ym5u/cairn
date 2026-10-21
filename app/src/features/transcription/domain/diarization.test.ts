import { describe, expect, it } from 'vitest'
import {
  analyserDiarisation,
  attribuer,
  intervenants,
  libelleIntervenant,
  versMarkdownAttribue,
} from './diarization'

describe('analyserDiarisation', () => {
  it('accepte les formes que sherpa-onnx a successivement imprimées', () => {
    const tours = analyserDiarisation(
      [
        '0.031 -- 1.743 speaker_00',
        '1.800 --> 4.200 speaker_01',
        '4.5 - 6.0 spk0',
      ].join('\n'),
    )
    expect(tours.map((t) => t.speaker)).toEqual(['speaker_00', 'speaker_01', 'spk0'])
    expect(tours[0]).toEqual({ start: 0.031, end: 1.743, speaker: 'speaker_00' })
  })

  it('ignore les bannières et les intervalles vides', () => {
    expect(analyserDiarisation('Loading model...\n2.0 -- 2.0 speaker_00\n')).toEqual([])
  })

  it('trie par début — attribuer compte dessus pour s’arrêter tôt', () => {
    const tours = analyserDiarisation('5.0 -- 6.0 b\n1.0 -- 2.0 a')
    expect(tours.map((t) => t.speaker)).toEqual(['a', 'b'])
  })
})

describe('attribuer', () => {
  const tours = [
    { start: 0, end: 10, speaker: 'speaker_00' },
    { start: 10, end: 20, speaker: 'speaker_01' },
  ]

  it('attribue au recouvrement majoritaire, pas à celui qui parlait au début', () => {
    // Le segment commence chez 00 mais appartient aux trois quarts à 01.
    const out = attribuer([{ start: 9, end: 13, text: 'à cheval' }], tours)
    expect(out[0].speaker).toBe('speaker_01')
  })

  it('laisse sans intervenant ce qui ne recouvre rien', () => {
    const out = attribuer([{ start: 30, end: 32, text: 'hors tours' }], tours)
    expect(out[0].speaker).toBeUndefined()
    expect(out[0].text).toBe('hors tours')
  })

  it('ne perd aucun segment', () => {
    const segments = [
      { start: 0, end: 2, text: 'un' },
      { start: 11, end: 12, text: 'deux' },
      { start: 99, end: 100, text: 'trois' },
    ]
    expect(attribuer(segments, tours)).toHaveLength(3)
  })
})

describe('versMarkdownAttribue', () => {
  const segments = [
    { start: 0, end: 2, text: 'Bonjour.', speaker: 'speaker_00' },
    { start: 2, end: 4, text: 'On commence ?', speaker: 'speaker_00' },
    { start: 65, end: 67, text: 'Oui.', speaker: 'speaker_01' },
  ]

  it('fusionne les segments consécutifs d’un même intervenant', () => {
    const md = versMarkdownAttribue(segments)
    expect(md).toContain('**speaker_00** *[00:00]*\nBonjour. On commence ?')
    expect(md).toContain('**speaker_01** *[01:05]*\nOui.')
  })

  it('substitue les vrais noms quand on les connaît', () => {
    expect(versMarkdownAttribue(segments, { speaker_00: 'Alice' })).toContain('**Alice**')
  })

  it('dit « Inconnu » plutôt que d’inventer', () => {
    expect(versMarkdownAttribue([{ start: 0, end: 1, text: 'x' }])).toContain('**Inconnu**')
  })
})

describe('intervenants', () => {
  it('liste dans l’ordre d’apparition, sans doublon', () => {
    expect(
      intervenants([
        { start: 0, end: 1, text: 'a', speaker: 'speaker_01' },
        { start: 1, end: 2, text: 'b', speaker: 'speaker_00' },
        { start: 2, end: 3, text: 'c', speaker: 'speaker_01' },
        { start: 3, end: 4, text: 'd' },
      ]),
    ).toEqual(['speaker_01', 'speaker_00'])
  })
})

describe('libelleIntervenant', () => {
  it('compte à partir de 1, comme un humain', () => {
    expect(libelleIntervenant('speaker_00')).toBe('Intervenant 1')
    expect(libelleIntervenant('spk3')).toBe('Intervenant 4')
    expect(libelleIntervenant('Alice')).toBe('Alice')
  })
})
