/**
 * Transcription through whisper.cpp (ADR-0005: external binary, no Rust).
 *
 * Audio is converted to 16 kHz mono WAV inside the webview and written to a
 * **fixed** path under the application data directory — which is what allows
 * locking down the permitted arguments in the Tauri capabilities — then
 * `whisper-cli` is run and its output parsed as it streams.
 */
import { appLocalDataDir, homeDir, join } from '@tauri-apps/api/path'
import { exists, mkdir, writeFile } from '@tauri-apps/plugin-fs'
import { Command } from '@tauri-apps/plugin-shell'
import { load } from '../../../domain/settings'
import { encodeWav } from '../../audio/domain/wav'
import { parseLine } from '../domain/whisper'
import type { Segment, TranscriberPort } from '../../../ports'
import { toMono16k } from '../../audio/adapters/conversion'
import { DisplayableError } from '../../../domain/errors'

const SUBFOLDER = 'transcription'
const WAV_NAME = 'entree.wav'

/** Reads an audio file from the vault. Supplied by the adapter, as for capture. */
export type AudioReader = (path: string) => Promise<Uint8Array>

/** Model path: the one from the settings, else the default under the home directory. */
export async function modelPath(): Promise<string> {
  const chosen = load().modeleWhisper.trim()
  if (chosen) {
    return chosen.startsWith('~/') ? join(await homeDir(), chosen.slice(2)) : chosen
  }
  return join(await homeDir(), '.cache', 'whisper', 'ggml-tiny.bin')
}

export class WhisperTranscriber implements TranscriberPort {
  #read: AudioReader
  /** Since the WAV path is fixed, transcriptions are serialised. */
  #file: Promise<unknown> = Promise.resolve()

  constructor(read: AudioReader) {
    this.#read = read
  }

  async transcribe(
    cheminAudio: string,
    options: { spokenLang?: string; progression?: (part: number) => void } = {},
  ): Promise<Segment[]> {
    const tache = this.#file.then(() => this.#lancer(cheminAudio, options))
    this.#file = tache.catch(() => undefined)
    return tache
  }

  async #lancer(
    cheminAudio: string,
    options: { spokenLang?: string; progression?: (part: number) => void },
  ): Promise<Segment[]> {
    const spokenLang = options.spokenLang ?? 'fr'
    // The language code reaches the arguments, so it is validated here too,
    // not solely relying on the capabilities' own validation.
    if (!/^[a-z]{2}$/.test(spokenLang))
      throw new DisplayableError('erreur.codeLangueInvalide', { spokenLang })

    const template = await modelPath()
    if (!(await exists(template))) {
      throw new DisplayableError('erreur.modeleWhisperIntrouvable', { path: template })
    }

    const bytes = await this.#read(cheminAudio)
    const { echantillons, duration } = await toMono16k(bytes)

    const folder = await join(await appLocalDataDir(), SUBFOLDER)
    await mkdir(folder, { recursive: true })
    const wav = await join(folder, WAV_NAME)
    await writeFile(wav, encodeWav(echantillons))

    const segments: Segment[] = []
    let remainder = ''
    let errors = ''

    const command = Command.create('whisper', [
      '-m',
      template,
      '-f',
      wav,
      '-l',
      spokenLang,
    ])
    command.stdout.on('data', (morceau: string) => {
      remainder += morceau
      const rows = remainder.split(/\r?\n/)
      remainder = rows.pop() ?? ''
      for (const row of rows) {
        const segment = parseLine(row)
        if (!segment) continue
        segments.push(segment)
        // Progress is derived from the timestamp reached, not from a line counter.
        if (duration > 0) options.progression?.(Math.min(1, segment.end / duration))
      }
    })
    command.stderr.on('data', (m: string) => {
      errors += m
    })

    const code = await new Promise<number>((resolve, rejeter) => {
      command.on('close', (d: { code: number | null }) => resolve(d.code ?? -1))
      command.on('error', (e: string) =>
        rejeter(new DisplayableError('erreur.whisperIntrouvable', { detail: String(e) })),
      )
      command.spawn().catch(rejeter)
    })

    const last = parseLine(remainder)
    if (last) segments.push(last)

    if (code !== 0 && !segments.length) {
      throw new DisplayableError('erreur.whisperEchec', {
        code,
        detail: errors.split('\n').slice(-5).join('\n'),
      })
    }
    options.progression?.(1)
    return segments
  }
}
