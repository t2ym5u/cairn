/**
 * Transcription par whisper.cpp (ADR-0005 : binaire externe, aucun Rust).
 *
 * L'audio est converti en WAV 16 kHz mono dans le webview, écrit à un chemin
 * **fixe** sous le répertoire de données de l'application — ce qui permet de
 * verrouiller les arguments autorisés dans les capacités Tauri — puis
 * `whisper-cli` est lancé et sa sortie analysée au fil de l'eau.
 */
import { appLocalDataDir, homeDir, join } from '@tauri-apps/api/path'
import { exists, mkdir, writeFile } from '@tauri-apps/plugin-fs'
import { Command } from '@tauri-apps/plugin-shell'
import { charger } from '../../domain/settings'
import { encoderWav } from '../../domain/wav'
import { analyserLigne } from '../../domain/whisper'
import type { Segment, TranscriberPort } from '../../ports'
import { versMono16k } from '../web/conversion'

const SOUS_DOSSIER = 'transcription'
const NOM_WAV = 'entree.wav'

/** Lit un fichier audio du coffre. Fourni par l'adaptateur, comme pour la capture. */
export type LecteurAudio = (chemin: string) => Promise<Uint8Array>

/** Chemin du modèle : celui des réglages, sinon le défaut sous le répertoire personnel. */
export async function cheminModele(): Promise<string> {
  const choisi = charger().modeleWhisper.trim()
  if (choisi) {
    return choisi.startsWith('~/')
      ? join(await homeDir(), choisi.slice(2))
      : choisi
  }
  return join(await homeDir(), '.cache', 'whisper', 'ggml-tiny.bin')
}

export class WhisperTranscriber implements TranscriberPort {
  #lire: LecteurAudio
  /** Le chemin du WAV étant fixe, les transcriptions sont sérialisées. */
  #file: Promise<unknown> = Promise.resolve()

  constructor(lire: LecteurAudio) {
    this.#lire = lire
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
    // Le code langue descend jusqu'aux arguments : on le valide ici aussi,
    // sans se reposer sur la seule validation des capacités.
    if (!/^[a-z]{2}$/.test(langue)) throw new Error(`Code langue invalide : ${langue}`)

    const modele = await cheminModele()
    if (!(await exists(modele))) {
      throw new Error(
        `Modèle whisper introuvable : ${modele}\n` +
          'Télécharger un modèle ggml et indiquer son chemin dans les réglages. ' +
          'Pour le français, ggml-large-v3-turbo donne les meilleurs résultats.',
      )
    }

    const octets = await this.#lire(cheminAudio)
    const { echantillons, duree } = await versMono16k(octets)

    const dossier = await join(await appLocalDataDir(), SOUS_DOSSIER)
    await mkdir(dossier, { recursive: true })
    const wav = await join(dossier, NOM_WAV)
    await writeFile(wav, encoderWav(echantillons))

    const segments: Segment[] = []
    let reste = ''
    let erreurs = ''

    const commande = Command.create('whisper', ['-m', modele, '-f', wav, '-l', langue])
    commande.stdout.on('data', (morceau: string) => {
      reste += morceau
      const lignes = reste.split(/\r?\n/)
      reste = lignes.pop() ?? ''
      for (const ligne of lignes) {
        const segment = analyserLigne(ligne)
        if (!segment) continue
        segments.push(segment)
        // L'avancement se déduit de l'horodatage atteint, pas d'un compteur de lignes.
        if (duree > 0) options.progression?.(Math.min(1, segment.fin / duree))
      }
    })
    commande.stderr.on('data', (m: string) => {
      erreurs += m
    })

    const code = await new Promise<number>((resoudre, rejeter) => {
      commande.on('close', (d: { code: number | null }) => resoudre(d.code ?? -1))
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
