/**
 * Transcription through whisper.cpp (ADR-0008), run by Node.
 *
 * Same steps as the application's adapter: the recording is decoded to 16 kHz
 * mono by the Web Audio API — no ffmpeg — written as WAV to a temporary
 * folder, then `whisper-cli` is run and its lines parsed as they stream, which
 * is where the progress comes from.
 */
import { existsSync } from 'node:fs'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  DisplayableError,
  encodeWav,
  parseDiarization,
  parseLine,
  type Segment,
  type SpeakerTurn,
  toMono16k,
} from '../core'
import { expandHome, isMissingProgram, run } from '../node/process'

export const modelPath = (chosen: string): string =>
  chosen.trim()
    ? expandHome(chosen.trim())
    : join(homedir(), '.cache', 'whisper', 'ggml-tiny.bin')

export interface Diarisation {
  segmentation: string
  embedding: string
}

/** Whether both diarisation models are set and present. Never throws. */
export function diarisationReady(d: Diarisation | undefined): d is Diarisation {
  return (
    !!d?.segmentation.trim() &&
    !!d.embedding.trim() &&
    existsSync(expandHome(d.segmentation.trim())) &&
    existsSync(expandHome(d.embedding.trim()))
  )
}

export interface Transcript {
  segments: Segment[]
  /** Speaker turns, when diarisation was asked for and succeeded. */
  turns?: SpeakerTurn[]
  /** Why diarisation was skipped, when it was asked for and failed. */
  diarisationError?: unknown
}

/**
 * Transcribes, and identifies speakers when the models are there.
 *
 * The audio is decoded and written once, for both tools. Diarisation is a
 * bonus: when it fails, the transcript is kept and the failure reported —
 * an hour of meeting is not thrown away for want of « who said what ».
 */
export async function transcribe(
  audio: Uint8Array,
  options: {
    model: string
    spokenLang: string
    diarisation?: Diarisation
    progress?: (part: number) => void
  },
): Promise<Transcript> {
  const { spokenLang } = options
  // The code reaches the arguments: validated here, not trusted to the settings.
  if (!/^[a-z]{2}$/.test(spokenLang))
    throw new DisplayableError('error.invalidLanguageCode', { langue: spokenLang })

  const model = modelPath(options.model)
  if (!existsSync(model))
    throw new DisplayableError('error.whisperModelNotFound', { path: model })

  const { echantillons, duration } = await toMono16k(audio)
  const folder = await mkdtemp(join(tmpdir(), 'cairn-whisper-'))
  const wav = join(folder, 'entree.wav')
  const segments: Segment[] = []
  let remainder = ''
  const result: Transcript = { segments }

  try {
    await writeFile(wav, encodeWav(echantillons))
    const r = await run('whisper-cli', ['-m', model, '-f', wav, '-l', spokenLang], {
      onStdout: (chunk) => {
        remainder += chunk
        const rows = remainder.split(/\r?\n/)
        remainder = rows.pop() ?? ''
        for (const row of rows) {
          const segment = parseLine(row)
          if (!segment) continue
          segments.push(segment)
          // Progress from the timestamp reached, not from a line count.
          if (duration > 0) options.progress?.(Math.min(1, segment.end / duration))
        }
      },
    })
    const last = parseLine(remainder)
    if (last) segments.push(last)
    if (r.code !== 0 && !segments.length) {
      throw new DisplayableError('error.whisperFailed', {
        code: r.code,
        detail: r.stderr.split('\n').slice(-5).join('\n'),
      })
    }
    if (diarisationReady(options.diarisation)) {
      try {
        result.turns = await diarise(wav, options.diarisation)
      } catch (e) {
        result.diarisationError = e
      }
    }
  } catch (e) {
    if (isMissingProgram(e))
      throw new DisplayableError('error.whisperNotFound', { detail: String(e) })
    throw e
  } finally {
    await rm(folder, { recursive: true, force: true })
  }
  options.progress?.(1)
  return result
}

/** sherpa-onnx over the WAV already written: speaker turns, unnamed. */
async function diarise(wav: string, d: Diarisation): Promise<SpeakerTurn[]> {
  let r: Awaited<ReturnType<typeof run>>
  try {
    r = await run('sherpa-onnx-offline-speaker-diarization', [
      '--clustering.num-clusters=-1',
      `--segmentation.pyannote-model=${expandHome(d.segmentation.trim())}`,
      `--embedding.model=${expandHome(d.embedding.trim())}`,
      wav,
    ])
  } catch (e) {
    if (isMissingProgram(e))
      throw new DisplayableError('error.sherpaNotFound', { detail: String(e) })
    throw e
  }
  // Turns on stdout, progress on stderr: a non-zero code is a failure even
  // with something printed.
  if (r.code !== 0) {
    throw new DisplayableError('error.diarisationFailed', {
      code: r.code,
      detail: r.stderr.trim(),
    })
  }
  return parseDiarization(r.stdout)
}

/**
 * Inserts or replaces a level-2 section of the body.
 *
 * The transcript goes under its own heading rather than in the frontmatter:
 * an hour of meeting has no business in metadata. A previous one is replaced.
 */
export function replaceSection(body: string, title: string, content: string): string {
  const block = `## ${title}\n\n${content.replace(/\s+$/, '')}\n`
  const escaped = title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const pattern = new RegExp(
    `^## ${escaped}[ \\t]*\\r?\\n[\\s\\S]*?(?=^## |(?![\\s\\S]))`,
    'm',
  )
  return pattern.test(body)
    ? body.replace(pattern, block)
    : `${body.replace(/\s*$/, '')}\n\n${block}`
}

/** The text under `## <title>`, up to the next level-2 heading; `null` when absent. */
export function sectionText(body: string, title: string): string | null {
  const escaped = title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const m = body.match(
    new RegExp(`^## ${escaped}[ \\t]*\\r?\\n([\\s\\S]*?)(?=^## |(?![\\s\\S]))`, 'm'),
  )
  return m ? m[1].trim() : null
}
