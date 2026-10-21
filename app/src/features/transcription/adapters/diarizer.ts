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
import { analyserDiarisation, type TourParole } from '../domain/diarization'
import { load } from '../../../domain/settings'
import { encoderWav } from '../../audio/domain/wav'
import type { DiarizerPort } from '../../../ports'
import { versMono16k } from '../../audio/adapters/conversion'
import type { LecteurAudio } from './transcriber'

const SOUS_DOSSIER = 'diarisation'
const NOM_WAV = 'entree.wav'

/** Resolves a configured path, expanding a leading `~/`. */
async function resoudre(chemin: string): Promise<string> {
  const propre = chemin.trim()
  if (!propre) return ''
  return propre.startsWith('~/') ? join(await homeDir(), propre.slice(2)) : propre
}

export class SherpaDiarizer implements DiarizerPort {
  #read: LecteurAudio
  /** The WAV path is fixed, so runs are serialised, as for transcription. */
  #file: Promise<unknown> = Promise.resolve()

  constructor(read: LecteurAudio) {
    this.#read = read
  }

  async #modeles(): Promise<{ segmentation: string; empreinte: string } | null> {
    const r = load()
    const segmentation = await resoudre(r.modeleSegmentation)
    const empreinte = await resoudre(r.modeleEmpreinte)
    if (!segmentation || !empreinte) return null
    return { segmentation, empreinte }
  }

  async disponible(): Promise<boolean> {
    try {
      const m = await this.#modeles()
      if (!m) return false
      return (await exists(m.segmentation)) && (await exists(m.empreinte))
    } catch {
      return false
    }
  }

  async segmenter(cheminAudio: string): Promise<TourParole[]> {
    const tache = this.#file.then(() => this.#lancer(cheminAudio))
    this.#file = tache.catch(() => undefined)
    return tache
  }

  async #lancer(cheminAudio: string): Promise<TourParole[]> {
    const m = await this.#modeles()
    if (!m) {
      throw new Error(
        'Modèles de diarisation non configurés. Indiquer dans les réglages les ' +
          'chemins des modèles de segmentation et d\'empreinte vocale.',
      )
    }
    for (const [label, chemin] of [
      ['segmentation', m.segmentation],
      ['empreinte vocale', m.empreinte],
    ] as const) {
      if (!(await exists(chemin))) {
        throw new Error(`Modèle de ${label} introuvable : ${chemin}`)
      }
    }

    const octets = await this.#read(cheminAudio)
    const { echantillons } = await versMono16k(octets)

    const folder = await join(await appLocalDataDir(), SOUS_DOSSIER)
    await mkdir(folder, { recursive: true })
    const wav = await join(folder, NOM_WAV)
    await writeFile(wav, encoderWav(echantillons))

    let sortie = ''
    let erreurs = ''
    const commande = Command.create('sherpa-diarize', [
      '--clustering.num-clusters=-1',
      `--segmentation.pyannote-model=${m.segmentation}`,
      `--embedding.model=${m.empreinte}`,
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
        rejeter(
          new Error(
            'sherpa-onnx-offline-speaker-diarization introuvable ou non exécutable. ' +
              `Installer sherpa-onnx et ses deux modèles. (${e})`,
          ),
        ),
      )
      commande.spawn().catch(rejeter)
    })

    // The tool prints its turns on stdout and its progress on stderr; a
    // non-zero code with usable output is still a failure worth reporting.
    if (code !== 0) {
      throw new Error(`Diarisation échouée (code ${code}).\n${erreurs.trim()}`)
    }
    return analyserDiarisation(sortie)
  }
}
