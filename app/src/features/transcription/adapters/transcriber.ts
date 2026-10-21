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
import { encoderWav } from '../../audio/domain/wav'
import { analyserLigne } from '../domain/whisper'
import type { Segment, TranscriberPort } from '../../../ports'
import { versMono16k } from '../../audio/adapters/conversion'

const SOUS_DOSSIER = 'transcription'
const NOM_WAV = 'entree.wav'

/** Reads an audio file from the vault. Supplied by the adapter, as for capture. */
export type LecteurAudio = (path: string) => Promise<Uint8Array>

/** Model path: the one from the settings, else the default under the home directory. */
export async function cheminModele(): Promise<string> {
  const chosen = load().modeleWhisper.trim()
  if (chosen) {
    return chosen.startsWith('~/')
      ? join(await homeDir(), chosen.slice(2))
      : chosen
  }
  return join(await homeDir(), '.cache', 'whisper', 'ggml-tiny.bin')
}

export class WhisperTranscriber implements TranscriberPort {
  #read: LecteurAudio
  /** Since the WAV path is fixed, transcriptions are serialised. */
  #file: Promise<unknown> = Promise.resolve()

  constructor(read: LecteurAudio) {
    this.#read = read
  }

  async transcrire(
    cheminAudio: string,
    options: { langue?: string; progression?: (part: number) => void } = {},
  ): Promise<Segment[]> {
    const tache = this.#file.then(() => this.#lancer(cheminAudio, options))
    this.#file = tache.catch(() => undefined)
    return tache
  }

  async #lancer(
    cheminAudio: string,
    options: { langue?: string; progression?: (part: number) => void },
  ): Promise<Segment[]> {
    const langue = options.langue ?? 'fr'
    // The language code reaches the arguments, so it is validated here too,
    // not solely relying on the capabilities' own validation.
    if (!/^[a-z]{2}$/.test(langue)) throw new Error(`Code langue invalide : ${langue}`)

    const template = await cheminModele()
    if (!(await exists(template))) {
      throw new Error(
        `Modèle whisper introuvable : ${template}\n` +
          'Télécharger un modèle ggml et indiquer son chemin dans les réglages. ' +
          'Pour le français, ggml-large-v3-turbo donne les meilleurs résultats.',
      )
    }

    const octets = await this.#read(cheminAudio)
    const { echantillons, duree } = await versMono16k(octets)

    const folder = await join(await appLocalDataDir(), SOUS_DOSSIER)
    await mkdir(folder, { recursive: true })
    const wav = await join(folder, NOM_WAV)
    await writeFile(wav, encoderWav(echantillons))

    const segments: Segment[] = []
    let reste = ''
    let erreurs = ''

    const commande = Command.create('whisper', ['-m', template, '-f', wav, '-l', langue])
    commande.stdout.on('data', (morceau: string) => {
      reste += morceau
      const rows = reste.split(/\r?\n/)
      reste = rows.pop() ?? ''
      for (const row of rows) {
        const segment = analyserLigne(row)
        if (!segment) continue
        segments.push(segment)
        // Progress is derived from the timestamp reached, not from a line counter.
        if (duree > 0) options.progression?.(Math.min(1, segment.end / duree))
      }
    })
    commande.stderr.on('data', (m: string) => {
      erreurs += m
    })

    const code = await new Promise<number>((resolve, rejeter) => {
      commande.on('close', (d: { code: number | null }) => resolve(d.code ?? -1))
      commande.on('error', (e: string) =>
        rejeter(
          new Error(
            `whisper-cli introuvable ou non exécutable. Installer whisper.cpp ` +
              `(brew install whisper.cpp). (${e})`,
          ),
        ),
      )
      commande.spawn().catch(rejeter)
    })

    const derniere = analyserLigne(reste)
    if (derniere) segments.push(derniere)

    if (code !== 0 && !segments.length) {
      throw new Error(
        `whisper-cli a échoué (code ${code}).\n${erreurs.split('\n').slice(-5).join('\n')}`,
      )
    }
    options.progression?.(1)
    return segments
  }
}
