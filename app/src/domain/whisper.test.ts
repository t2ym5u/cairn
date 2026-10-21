import { describe, expect, it } from 'vitest'
import { analyserLigne, analyserSortie, versMarkdown } from './whisper'
import { encoderWav, TAUX_WHISPER } from './wav'

describe('analyserLigne', () => {
  it('analyse un segment horodaté', () => {
    expect(analyserLigne('[00:00:01.200 --> 00:00:04.900]   Bonjour à tous')).toEqual({
      start: 1.2,
      fin: 4.9,
      texte: 'Bonjour à tous',
    })
  })

  it('convertit heures et minutes en secondes', () => {
    expect(analyserLigne('[01:02:03.500 --> 01:02:04.000]  x')?.start).toBeCloseTo(3723.5)
  })

  it('ignore les lignes de journal et les bannières', () => {
    expect(analyserLigne('whisper_init_from_file_with_params_no_state: loading')).toBeNull()
    expect(analyserLigne('')).toBeNull()
  })

  it('ignore un segment au texte vide', () => {
    // whisper émet des segments vides sur les silences : les garder polluerait
    // la transcription de lignes sans content.
    expect(analyserLigne('[00:00:00.000 --> 00:00:02.000]  ')).toBeNull()
  })
})

describe('ligne réelle de whisper-cli 1.9.5', () => {
  it('analyse la sortie capturée sur l\'échantillon jfk.wav', () => {
    // Ligne relevée telle quelle le 21/10/2026, pour figer le format attendu.
    const brute =
      '[00:00:00.000 --> 00:00:10.500]   And so, my fellow Americans, ask not ' +
      'what your country can do for you, ask what you can do for your country.'
    expect(analyserLigne(brute)).toMatchObject({
      start: 0,
      fin: 10.5,
      texte: expect.stringContaining('fellow Americans'),
    })
  })
})

describe('analyserSortie', () => {
  it('ne retient que les segments au milieu du bruit', () => {
    const sortie = [
      'whisper_model_load: loading model',
      '',
      '[00:00:00.000 --> 00:00:02.000]   Premier',
      'system_info: n_threads = 4',
      '[00:00:02.000 --> 00:00:04.000]   Second',
    ].join('\n')
    expect(analyserSortie(sortie).map((s) => s.texte)).toEqual(['Premier', 'Second'])
  })
})

describe('versMarkdown', () => {
  it('horodate chaque segment en minutes et secondes', () => {
    expect(versMarkdown([{ start: 65, fin: 70, texte: 'Salut' }])).toBe('**[01:05]** Salut')
  })
})

describe('encoderWav', () => {
  it('produit un en-tête RIFF/WAVE conforme', () => {
    const wav = encoderWav(new Float32Array([0, 0.5, -0.5]))
    const texte = (d: number, n: number) =>
      String.fromCharCode(...wav.slice(d, d + n))
    expect(texte(0, 4)).toBe('RIFF')
    expect(texte(8, 4)).toBe('WAVE')
    expect(texte(36, 4)).toBe('data')
    expect(wav.length).toBe(44 + 3 * 2)

    const vue = new DataView(wav.buffer)
    expect(vue.getUint16(22, true)).toBe(1) // mono
    expect(vue.getUint32(24, true)).toBe(TAUX_WHISPER)
    expect(vue.getUint16(34, true)).toBe(16) // bits
  })

  it('écrête au lieu de replier les valeurs hors bornes', () => {
    // Sans écrêtage, 1.5 déborderait l'entier signé et produirait un craquement.
    const vue = new DataView(encoderWav(new Float32Array([1.5, -1.5])).buffer)
    expect(vue.getInt16(44, true)).toBe(0x7fff)
    expect(vue.getInt16(46, true)).toBe(-0x8000)
  })
})
