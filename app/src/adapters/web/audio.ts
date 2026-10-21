/**
 * Audio capture through the standard web APIs.
 *
 * Shared by both adapters: `getUserMedia` and `MediaRecorder` exist in the
 * Tauri webview just as they do in a browser. Only writing the file differs,
 * hence the injected writer (ADR-0005).
 *
 * System audio goes through BlackHole, which presents itself as an ordinary
 * input device — no native code required.
 */
import type { AudioPort, EtatCapture, Peripherique } from '../../ports'

/** Recordings folder, at the vault root. */
export const DOSSIER_AUDIO = '_audio'

/** Known drivers that expose system audio as an input. */
const MOTIFS_SON_SYSTEME = /blackhole|soundflower|loopback|aggregate|agrégé|multi-?output/i

/** In order of preference. WKWebView only produces AAC in an MP4 container. */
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
  #context?: AudioContext
  #flux: MediaStream[] = []
  #enregistreur?: MediaRecorder
  #morceaux: Blob[] = []
  #analyseur?: AnalyserNode
  #start = 0
  #ext = 'webm'

  constructor(ecrire: Ecrivain) {
    this.#ecrire = ecrire
  }

  /**
   * Lists the audio inputs. Labels are only filled in after a first
   * permission grant: we ask for it up front, otherwise the list is anonymous
   * and BlackHole becomes undetectable.
   */
  async peripheriques(): Promise<Peripherique[]> {
    try {
      const amorce = await navigator.mediaDevices.getUserMedia({ audio: true })
      amorce.getTracks().forEach((t) => t.stop())
    } catch {
      // Permission denied: list anyway, without labels.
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
   * Starts capturing. Several devices are mixed into a single stream — that is
   * how one's own voice and the call's are caught at the same time.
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

    const context = new AudioContext()
    const destination = context.createMediaStreamDestination()
    const analyseur = context.createAnalyser()
    analyseur.fftSize = 512
    for (const flux of this.#flux) {
      const source = context.createMediaStreamSource(flux)
      source.connect(destination)
      source.connect(analyseur)
    }
    this.#context = context
    this.#analyseur = analyseur

    this.#morceaux = []
    const enregistreur = new MediaRecorder(destination.stream, { mimeType: format.mime })
    enregistreur.ondataavailable = (e) => {
      if (e.data.size) this.#morceaux.push(e.data)
    }
    // One chunk per second: if the application dies, only a second is lost.
    enregistreur.start(1000)
    this.#enregistreur = enregistreur
    this.#start = performance.now()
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

  /** RMS amplitude of the mixed stream, normalised, for the level meter. */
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
