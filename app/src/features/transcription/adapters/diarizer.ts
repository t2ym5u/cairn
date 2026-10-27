/**
 * Speaker diarisation through sherpa-onnx (ADR-0005: external binary, no Rust).
 *
 * Same shape as the transcriber: the audio is converted to 16 kHz mono inside
 * the webview, written to a **fixed** path under the application data
 * directory — which is what allows locking the permitted arguments down in the
 * Tauri capabilities — and the binary is run over it.
 *
 * Two ONNX models are required and neither ships with the application. That is
 * why `disponible()` exists and why nothing here throws on a missing file: a
 * vault without the models must transcribe exactly as it did before.
 */
import { appLocalDataDir, homeDir, join } from '@tauri-apps/api/path'
import { exists, mkdir, writeFile } from '@tauri-apps/plugin-fs'
import { Command } from '@tauri-apps/plugin-shell'
import { parseDiarization, type SpeakerTurn } from '../domain/diarization'
import { load } from '../../../domain/settings'
import { encodeWav } from '../../audio/domain/wav'
import type { DiarizerPort } from '../../../ports'
import { toMono16k } from '../../audio/adapters/conversion'
import type { AudioReader } from './transcriber'
import { DisplayableError } from '../../../domain/errors'

const SUBFOLDER = 'diarisation'
const WAV_NAME = 'entree.wav'

/** Resolves a configured path, expanding a leading `~/`. */
async function modelPath(chemin: string): Promise<string> {
  const propre = chemin.trim()
  if (!propre) return ''
  return propre.startsWith('~/') ? join(await homeDir(), propre.slice(2)) : propre
}

export class SherpaDiarizer implements DiarizerPort {
  #read: AudioReader
  /** The WAV path is fixed, so runs are serialised, as for transcription. */
  #file: Promise<unknown> = Promise.resolve()

  constructor(read: AudioReader) {
    this.#read = read
  }

  async #modeles(): Promise<{ segmentation: string; fingerprint: string } | null> {
    const r = load()
    const segmentation = await modelPath(r.modeleSegmentation)
    const fingerprint = await modelPath(r.modeleEmpreinte)
    if (!segmentation || !fingerprint) return null
    return { segmentation, fingerprint }
  }

  async disponible(): Promise<boolean> {
    try {
      const m = await this.#modeles()
      if (!m) return false
      return (await exists(m.segmentation)) && (await exists(m.fingerprint))
    } catch {
      return false
    }
  }

  async segmenter(cheminAudio: string): Promise<SpeakerTurn[]> {
    const tache = this.#file.then(() => this.#lancer(cheminAudio))
    this.#file = tache.catch(() => undefined)
    return tache
  }

  async #lancer(cheminAudio: string): Promise<SpeakerTurn[]> {
    const m = await this.#modeles()
    if (!m) {
      throw new DisplayableError('erreur.diarisationNonConfiguree')
    }
    for (const [label, chemin] of [
      ['segmentation', m.segmentation],
      ['fingerprint vocale', m.fingerprint],
    ] as const) {
      if (!(await exists(chemin))) {
        throw new DisplayableError('erreur.modeleDiarisationIntrouvable', {
          modele: label,
          chemin,
        })
      }
    }

    const octets = await this.#read(cheminAudio)
    const { echantillons } = await toMono16k(octets)

    const folder = await join(await appLocalDataDir(), SUBFOLDER)
    await mkdir(folder, { recursive: true })
    const wav = await join(folder, WAV_NAME)
    await writeFile(wav, encodeWav(echantillons))

    let sortie = ''
    let erreurs = ''
    const commande = Command.create('sherpa-diarize', [
      '--clustering.num-clusters=-1',
      `--segmentation.pyannote-model=${m.segmentation}`,
      `--embedding.model=${m.fingerprint}`,
      wav,
    ])
    commande.stdout.on('data', (morceau: string) => {
      sortie += morceau
    })
    commande.stderr.on('data', (morceau: string) => {
      erreurs += morceau
    })

    const code = await new Promise<number>((resolve, rejeter) => {
      commande.on('close', (d: { code: number | null }) => resolve(d.code ?? -1))
      commande.on('error', (e: string) =>
        rejeter(new DisplayableError('erreur.sherpaIntrouvable', { detail: String(e) })),
      )
      commande.spawn().catch(rejeter)
    })

    // The tool prints its turns on stdout and its progress on stderr; a
    // non-zero code with usable output is still a failure worth reporting.
    if (code !== 0) {
      throw new DisplayableError('erreur.diarisationEchec', {
        code,
        detail: erreurs.trim(),
      })
    }
    return parseDiarization(sortie)
  }
}
