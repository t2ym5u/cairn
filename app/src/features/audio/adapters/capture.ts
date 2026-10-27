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
import type { AudioPort, EtatCapture, Peripherique } from '../../../ports'
import { ErreurAffichable } from '../../../domain/errors'
import { DOSSIER_AUDIO } from '../../../domain/attachments'

/** Recordings folder, at the vault root. */

/** Known drivers that expose system audio as an input. */
const MOTIFS_SON_SYSTEME =
  /blackhole|soundflower|loopback|aggregate|agrégé|multi-?output/i

/** In order of preference. WKWebView only produces AAC in an MP4 container. */
const FORMATS: { mime: string; ext: string }[] = [
  { mime: 'audio/mp4', ext: 'm4a' },
  { mime: 'audio/webm;codecs=opus', ext: 'webm' },
  { mime: 'audio/webm', ext: 'webm' },
  { mime: 'audio/ogg;codecs=opus', ext: 'ogg' },
]

const choisirFormat = (): { mime: string; ext: string } => {
  if (typeof MediaRecorder === 'undefined') {
    throw new ErreurAffichable('erreur.mediaRecorderIndisponible')
  }
  const ok = FORMATS.find((f) => MediaRecorder.isTypeSupported(f.mime))
  if (!ok) throw new ErreurAffichable('erreur.aucunFormatAudio')
  return ok
}

const horodatage = (): string =>
  new Date().toISOString().replace(/[:.]/g, '-').replace(/Z$/, '')

export type Ecrivain = (path: string, octets: Uint8Array) => Promise<string>

export class CaptureAudio implements AudioPort {
  #write: Ecrivain
  #context?: AudioContext
  #flux: MediaStream[] = []
  #enregistreur?: MediaRecorder
  #parts: Blob[] = []
  #analyseur?: AnalyserNode
  #start = 0
  #ext = 'webm'

  constructor(write: Ecrivain) {
    this.#write = write
  }

  /**
   * Lists the audio inputs. Labels are only filled in after a first
   * permission grant: we ask for it up front, otherwise the list is anonymous
   * and BlackHole becomes undetectable.
   */
  async peripheriques(): Promise<Peripherique[]> {
    try {
      const amorce = await navigator.mediaDevices.getUserMedia({ audio: true })
      for (const t of amorce.getTracks()) t.stop()
    } catch {
      // Permission denied: list anyway, without labels.
    }
    const tous = await navigator.mediaDevices.enumerateDevices()
    return tous
      .filter((d) => d.kind === 'audioinput')
      .map((d) => ({
        id: d.deviceId,
        name: d.label || 'Entrée sans nom',
        sonSysteme: MOTIFS_SON_SYSTEME.test(d.label),
      }))
  }

  /**
   * Starts capturing. Several devices are mixed into a single stream — that is
   * how one's own voice and the call's are caught at the same time.
   */
  async demarrer(ids: string[]): Promise<void> {
    if (this.#enregistreur) throw new ErreurAffichable('erreur.enregistrementDejaEnCours')
    if (!ids.length) throw new ErreurAffichable('erreur.aucunPeripherique')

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

    this.#parts = []
    const enregistreur = new MediaRecorder(destination.stream, { mimeType: format.mime })
    enregistreur.ondataavailable = (e) => {
      if (e.data.size) this.#parts.push(e.data)
    }
    // One chunk per second: if the application dies, only a second is lost.
    enregistreur.start(1000)
    this.#enregistreur = enregistreur
    this.#start = performance.now()
  }

  async arreter(): Promise<string> {
    const enregistreur = this.#enregistreur
    if (!enregistreur) throw new ErreurAffichable('erreur.aucunEnregistrementEnCours')

    const octets = await new Promise<Uint8Array>((resolve, rejeter) => {
      enregistreur.onerror = () =>
        rejeter(new ErreurAffichable('erreur.echecEnregistrement'))
      enregistreur.onstop = async () => {
        const blob = new Blob(this.#parts, { type: enregistreur.mimeType })
        resolve(new Uint8Array(await blob.arrayBuffer()))
      }
      enregistreur.stop()
    })

    this.#cleanup()
    if (!octets.length) throw new ErreurAffichable('erreur.enregistrementVideSansSon')
    return this.#write(`${DOSSIER_AUDIO}/${horodatage()}.${this.#ext}`, octets)
  }

  etat(): EtatCapture {
    if (!this.#enregistreur) return { enCours: false, duree: 0, level: 0 }
    return {
      enCours: true,
      duree: (performance.now() - this.#start) / 1000,
      level: this.#level(),
    }
  }

  /** RMS amplitude of the mixed stream, normalised, for the level meter. */
  #level(): number {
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

  #cleanup() {
    for (const f of this.#flux) {
      for (const t of f.getTracks()) t.stop()
    }
    this.#flux = []
    void this.#context?.close()
    this.#context = undefined
    this.#analyseur = undefined
    this.#enregistreur = undefined
    this.#parts = []
  }
}
