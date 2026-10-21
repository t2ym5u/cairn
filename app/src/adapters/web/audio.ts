/**
 * Capture audio par les API web standard.
 *
 * Partagé par les deux adaptateurs : `getUserMedia` et `MediaRecorder` existent
 * aussi bien dans le webview Tauri que dans un navigateur. Seule l'écriture du
 * fichier diffère, d'où l'injection d'un écrivain (ADR-0005).
 *
 * Le son système passe par BlackHole, qui se présente comme un périphérique
 * d'entrée ordinaire — aucun code natif n'est nécessaire.
 */
import type { AudioPort, EtatCapture, Peripherique } from '../../ports'

/** Dossier des enregistrements, à la racine du coffre. */
export const DOSSIER_AUDIO = '_audio'

/** Pilotes connus qui exposent le son système comme une entrée. */
const MOTIFS_SON_SYSTEME = /blackhole|soundflower|loopback|aggregate|agrégé|multi-?output/i

/** Par ordre de préférence. WKWebView ne produit que de l'AAC en conteneur MP4. */
const FORMATS: { mime: string; ext: string }[] = [
  { mime: 'audio/mp4', ext: 'm4a' },
  { mime: 'audio/webm;codecs=opus', ext: 'webm' },
  { mime: 'audio/webm', ext: 'webm' },
  { mime: 'audio/ogg;codecs=opus', ext: 'ogg' },
]

const choisirFormat = (): { mime: string; ext: string } => {
  if (typeof MediaRecorder === 'undefined') {
    throw new Error("MediaRecorder n'est pas disponible dans cet environnement.")
  }
  const ok = FORMATS.find((f) => MediaRecorder.isTypeSupported(f.mime))
  if (!ok) throw new Error("Aucun format d'enregistrement supporté par ce webview.")
  return ok
}

const horodatage = (): string =>
  new Date().toISOString().replace(/[:.]/g, '-').replace(/Z$/, '')

export type Ecrivain = (chemin: string, octets: Uint8Array) => Promise<string>

export class CaptureAudio implements AudioPort {
  #ecrire: Ecrivain
  #contexte?: AudioContext
  #flux: MediaStream[] = []
  #enregistreur?: MediaRecorder
  #morceaux: Blob[] = []
  #analyseur?: AnalyserNode
  #debut = 0
  #ext = 'webm'

  constructor(ecrire: Ecrivain) {
    this.#ecrire = ecrire
  }

  /**
   * Liste les entrées audio. Les libellés ne sont renseignés qu'après une
   * première autorisation : on la demande d'abord, sinon la liste est anonyme
   * et BlackHole devient indétectable.
   */
  async peripheriques(): Promise<Peripherique[]> {
    try {
      const amorce = await navigator.mediaDevices.getUserMedia({ audio: true })
      amorce.getTracks().forEach((t) => t.stop())
    } catch {
      // Autorisation refusée : on liste quand même, sans libellés.
    }
    const tous = await navigator.mediaDevices.enumerateDevices()
    return tous
      .filter((d) => d.kind === 'audioinput')
      .map((d) => ({
        id: d.deviceId,
        nom: d.label || 'Entrée sans nom',
        sonSysteme: MOTIFS_SON_SYSTEME.test(d.label),
      }))
  }

  /**
   * Démarre la capture. Plusieurs périphériques sont mixés en un seul flux —
   * c'est ainsi qu'on capte simultanément sa propre voix et celle de la visio.
   */
  async demarrer(ids: string[]): Promise<void> {
    if (this.#enregistreur) throw new Error('Un enregistrement est déjà en cours.')
    if (!ids.length) throw new Error('Aucun périphérique sélectionné.')

    const format = choisirFormat()
    this.#ext = format.ext
    this.#flux = await Promise.all(
      ids.map((deviceId) =>
        navigator.mediaDevices.getUserMedia({
          audio: { deviceId: { exact: deviceId }, echoCancellation: false },
        }),
      ),
    )

    const contexte = new AudioContext()
    const destination = contexte.createMediaStreamDestination()
    const analyseur = contexte.createAnalyser()
    analyseur.fftSize = 512
    for (const flux of this.#flux) {
      const source = contexte.createMediaStreamSource(flux)
      source.connect(destination)
      source.connect(analyseur)
    }
    this.#contexte = contexte
    this.#analyseur = analyseur

    this.#morceaux = []
    const enregistreur = new MediaRecorder(destination.stream, { mimeType: format.mime })
    enregistreur.ondataavailable = (e) => {
      if (e.data.size) this.#morceaux.push(e.data)
    }
    // Un morceau par seconde : si l'application tombe, on ne perd qu'une seconde.
    enregistreur.start(1000)
    this.#enregistreur = enregistreur
    this.#debut = performance.now()
  }

  async arreter(): Promise<string> {
    const enregistreur = this.#enregistreur
    if (!enregistreur) throw new Error('Aucun enregistrement en cours.')

    const octets = await new Promise<Uint8Array>((resoudre, rejeter) => {
      enregistreur.onerror = () => rejeter(new Error("Échec de l'enregistrement."))
      enregistreur.onstop = async () => {
        const blob = new Blob(this.#morceaux, { type: enregistreur.mimeType })
        resoudre(new Uint8Array(await blob.arrayBuffer()))
      }
      enregistreur.stop()
    })

    this.#nettoyer()
    if (!octets.length) throw new Error('Enregistrement vide : aucun son capté.')
    return this.#ecrire(`${DOSSIER_AUDIO}/${horodatage()}.${this.#ext}`, octets)
  }

  etat(): EtatCapture {
    if (!this.#enregistreur) return { enCours: false, duree: 0, niveau: 0 }
    return {
      enCours: true,
      duree: (performance.now() - this.#start) / 1000,
      niveau: this.#niveau(),
    }
  }

  /** Amplitude efficace du flux mixé, normalisée, pour l'indicateur de niveau. */
  #niveau(): number {
    if (!this.#analyseur) return 0
    const tampon = new Uint8Array(this.#analyseur.fftSize)
    this.#analyseur.getByteTimeDomainData(tampon)
    let somme = 0
    for (const v of tampon) {
      const ecart = (v - 128) / 128
      somme += ecart * ecart
    }
    return Math.min(1, Math.sqrt(somme / tampon.length) * 4)
  }

  #nettoyer() {
    this.#flux.forEach((f) => f.getTracks().forEach((t) => t.stop()))
    this.#flux = []
    void this.#context?.close()
    this.#context = undefined
    this.#analyseur = undefined
    this.#enregistreur = undefined
    this.#morceaux = []
  }
}
