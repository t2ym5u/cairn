import { describe, expect, it } from 'vitest'
import { parseLine, parseOutput, toMarkdown } from './whisper'
import { encodeWav, WHISPER_RATE } from '../../audio/domain/wav'

describe('parseLine', () => {
  it('parses a timestamped segment', () => {
    expect(parseLine('[00:00:01.200 --> 00:00:04.900]   Bonjour à tous')).toEqual({
      start: 1.2,
      end: 4.9,
      text: 'Bonjour à tous',
    })
  })

  it('converts hours and minutes into seconds', () => {
    expect(parseLine('[01:02:03.500 --> 01:02:04.000]  x')?.start).toBeCloseTo(3723.5)
  })

  it('ignores log lines and banners', () => {
    expect(parseLine('whisper_init_from_file_with_params_no_state: loading')).toBeNull()
    expect(parseLine('')).toBeNull()
  })

  it('ignores a segment with empty text', () => {
    // whisper emits empty segments over silences: keeping them would litter the
    // transcript with contentless lines.
    expect(parseLine('[00:00:00.000 --> 00:00:02.000]  ')).toBeNull()
  })
})

describe('a real line from whisper-cli 1.9.5', () => {
  it('parses the output captured on the jfk.wav sample', () => {
    // Line captured verbatim on 2026-10-21, to pin down the expected format.
    const rawOne =
      '[00:00:00.000 --> 00:00:10.500]   And so, my fellow Americans, ask not ' +
      'what your country can do for you, ask what you can do for your country.'
    expect(parseLine(rawOne)).toMatchObject({
      start: 0,
      end: 10.5,
      text: expect.stringContaining('fellow Americans'),
    })
  })
})

describe('parseOutput', () => {
  it('keeps only the segments amid the noise', () => {
    const output = [
      'whisper_model_load: loading model',
      '',
      '[00:00:00.000 --> 00:00:02.000]   Premier',
      'system_info: n_threads = 4',
      '[00:00:02.000 --> 00:00:04.000]   Second',
    ].join('\n')
    expect(parseOutput(output).map((s) => s.text)).toEqual(['Premier', 'Second'])
  })
})

describe('toMarkdown', () => {
  it('timestamps each segment in minutes and seconds', () => {
    expect(toMarkdown([{ start: 65, end: 70, text: 'Salut' }])).toBe('**[01:05]** Salut')
  })
})

describe('encodeWav', () => {
  it('produces a conformant RIFF/WAVE header', () => {
    const wav = encodeWav(new Float32Array([0, 0.5, -0.5]))
    const text = (d: number, n: number) => String.fromCharCode(...wav.slice(d, d + n))
    expect(text(0, 4)).toBe('RIFF')
    expect(text(8, 4)).toBe('WAVE')
    expect(text(36, 4)).toBe('data')
    expect(wav.length).toBe(44 + 3 * 2)

    const view = new DataView(wav.buffer)
    expect(view.getUint16(22, true)).toBe(1) // mono
    expect(view.getUint32(24, true)).toBe(WHISPER_RATE)
    expect(view.getUint16(34, true)).toBe(16) // bits
  })

  it('clips instead of wrapping values outside the bounds', () => {
    // Without clipping, 1.5 would overflow the signed integer and crackle.
    const view = new DataView(encodeWav(new Float32Array([1.5, -1.5])).buffer)
    expect(view.getInt16(44, true)).toBe(0x7fff)
    expect(view.getInt16(46, true)).toBe(-0x8000)
  })
})
