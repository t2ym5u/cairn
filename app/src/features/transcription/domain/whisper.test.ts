import { describe, expect, it } from 'vitest'
import { analyserLigne, analyserSortie, versMarkdown } from './whisper'
import { encoderWav, TAUX_WHISPER } from '../../audio/domain/wav'

describe('analyserLigne', () => {
  it('analyse un segment horodaté', () => {
    expect(analyserLigne('[00:00:01.200 --> 00:00:04.900]   Bonjour à tous')).toEqual({
      start: 1.2,
      end: 4.9,
      text: 'Bonjour à tous',
    })
  })

  it('convertit heures et minutes en secondes', () => {
    expect(analyserLigne('[01:02:03.500 --> 01:02:04.000]  x')?.start).toBeCloseTo(3723.5)
  })

  it('ignore les lignes de journal et les bannières', () => {
    expect(
      analyserLigne('whisper_init_from_file_with_params_no_state: loading'),
    ).toBeNull()
    expect(analyserLigne('')).toBeNull()
  })

  it('ignore un segment au texte vide', () => {
    // whisper emits empty segments over silences: keeping them would litter the
    // transcript with contentless lines.
    expect(analyserLigne('[00:00:00.000 --> 00:00:02.000]  ')).toBeNull()
  })
})

describe('ligne réelle de whisper-cli 1.9.5', () => {
  it("analyse la sortie capturée sur l'échantillon jfk.wav", () => {
    // Line captured verbatim on 2026-10-21, to pin down the expected format.
    const brute =
      '[00:00:00.000 --> 00:00:10.500]   And so, my fellow Americans, ask not ' +
      'what your country can do for you, ask what you can do for your country.'
    expect(analyserLigne(brute)).toMatchObject({
      start: 0,
      end: 10.5,
      text: expect.stringContaining('fellow Americans'),
    })
  })
})

describe('analyserSortie', () => {
  it('ne retient que les segments au milieu du bruit', () => {
    const output = [
      'whisper_model_load: loading model',
      '',
      '[00:00:00.000 --> 00:00:02.000]   Premier',
      'system_info: n_threads = 4',
      '[00:00:02.000 --> 00:00:04.000]   Second',
    ].join('\n')
    expect(analyserSortie(output).map((s) => s.text)).toEqual(['Premier', 'Second'])
  })
})

describe('versMarkdown', () => {
  it('horodate chaque segment en minutes et secondes', () => {
    expect(versMarkdown([{ start: 65, end: 70, text: 'Salut' }])).toBe(
      '**[01:05]** Salut',
    )
  })
})

describe('encoderWav', () => {
  it('produit un en-tête RIFF/WAVE conforme', () => {
    const wav = encoderWav(new Float32Array([0, 0.5, -0.5]))
    const text = (d: number, n: number) => String.fromCharCode(...wav.slice(d, d + n))
    expect(text(0, 4)).toBe('RIFF')
    expect(text(8, 4)).toBe('WAVE')
    expect(text(36, 4)).toBe('data')
    expect(wav.length).toBe(44 + 3 * 2)

    const view = new DataView(wav.buffer)
    expect(view.getUint16(22, true)).toBe(1) // mono
    expect(view.getUint32(24, true)).toBe(TAUX_WHISPER)
    expect(view.getUint16(34, true)).toBe(16) // bits
  })

  it('écrête au lieu de replier les valeurs hors bornes', () => {
    // Without clipping, 1.5 would overflow the signed integer and crackle.
    const view = new DataView(encoderWav(new Float32Array([1.5, -1.5])).buffer)
    expect(view.getInt16(44, true)).toBe(0x7fff)
    expect(view.getInt16(46, true)).toBe(-0x8000)
  })
})
