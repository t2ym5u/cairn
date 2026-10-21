/**
 * Adaptateur factice complet. Fait tourner l'interface sans Tauri ni Rust.
 *
 * Les ports non encore implémentés échouent explicitement plutôt que de
 * renvoyer du faux : une fonctionnalité absente doit se voir.
 */
import type { Entity } from '../../domain/types'
import type {
  CalendrierPort,
  CapturePort,
  Critere,
  CritereAgrege,
  Groupe,
  ExtractorPort,
  IndexPort,
  Platform,
  Resultat,
  RunnerPort,
  ShellPort,
  TranscriberPort,
} from '../../ports'
import { CaptureAudio } from '../web/audio'
import { MockVault } from './vault'

const absent = (quoi: string) => (): never => {
  throw new Error(`${quoi} : non disponible dans l'adaptateur factice. Lancer l'application Tauri.`)
}

/** Index en mémoire : sous-chaîne au lieu de FTS5, suffisant pour l'amorçage. */
class MockIndex implements IndexPort {
  #entites: Entity[] = []

  async utiliser() {
    this.#entites = []
  }

  async reconstruire(entites: Entity[]) {
    this.#entites = entites
  }
  async majEntite(entite: Entity) {
    this.#entites = [...this.#entites.filter((e) => e.id !== entite.id), entite]
  }
  async retirer(id: string) {
    this.#entites = this.#entites.filter((e) => e.id !== id)
  }
  async chercher(critere: Critere): Promise<Resultat[]> {
    const q = critere.texte?.toLowerCase().trim()
    let r = this.#entites
    if (critere.types?.length) r = r.filter((e) => critere.types!.includes(e.type))
    if (critere.project) r = r.filter((e) => (e as { project?: string }).project === critere.project)
    if (critere.tags?.length) r = r.filter((e) => critere.tags!.some((t) => e.tags.includes(t)))
    if (q) {
      // Titre, content **et** tags, comme l'index FTS5.
      r = r.filter(
        (e) =>
          e.title.toLowerCase().includes(q) ||
          e.content.toLowerCase().includes(q) ||
          e.tags.some((t) => t.toLowerCase().includes(q)),
      )
    }
    return r
      .slice(0, critere.limite ?? 50)
      .map((entite) => ({ entite, score: entite.title.toLowerCase() === q ? 1 : 0.5 }))
  }
  async agreger(critere: CritereAgrege): Promise<Groupe[]> {
    const lignes = (await this.chercher({ ...critere, limite: 10_000 })).map((r) => r.entite)
    const seaux = new Map<string | null, number[]>()
    for (const e of lignes) {
      const cle = (e as unknown as Record<string, unknown>)[critere.grouperPar]
      const k = cle === undefined || cle === null ? null : String(cle)
      const brut = critere.sur
        ? Number((e as unknown as Record<string, unknown>)[critere.sur])
        : 1
      seaux.set(k, [...(seaux.get(k) ?? []), Number.isFinite(brut) ? brut : 0])
    }
    const reduire = (v: number[]): number => {
      switch (critere.agregat ?? 'compte') {
        case 'somme': return v.reduce((a, b) => a + b, 0)
        case 'moyenne': return v.reduce((a, b) => a + b, 0) / v.length
        case 'min': return Math.min(...v)
        case 'max': return Math.max(...v)
        default: return v.length
      }
    }
    return [...seaux]
      .map(([cle, v]) => ({ cle, valeur: reduire(v) }))
      .sort((a, b) => b.valeur - a.valeur)
      .slice(0, critere.limite ?? 100)
  }

  chercherSemantique = absent('Recherche sémantique')
  async retroliens(id: string) {
    const nu = id.replace(/\.md$/i, '')
    return this.#entites.filter((e) => e.links.some((l) => l === id || l === nu))
  }
}

const mockTranscriber: TranscriberPort = { transcrire: absent('Transcription') }

const mockExtractor: ExtractorPort = {
  moteursDisponibles: async () => [],
  extraire: absent('Extraction'),
}

const mockShell: ShellPort = {
  ouvrirChemin: absent('Ouverture native'),
  ouvrirUrl: async (url) => void window.open(url, '_blank', 'noopener'),
  reveler: absent('Révélation dans le Finder'),
  urlCoffre: async () => '',
  ouvrirProjet: absent('Ouverture dans un éditeur de code'),
}

const mockRunner: RunnerPort = { executer: absent('Exécution de code') }

const mockCapture: CapturePort = {
  // Un raccourci global n'existe pas dans un navigateur : l'absence est
  // silencieuse ici, puisqu'aucune action utilisateur n'en dépend.
  activer: async () => {},
  desactiver: async () => {},
}

const mockCalendrier: CalendrierPort = { recuperer: absent('Calendrier') }

export function creerMockPlatform(): Platform {
  const vault = new MockVault()
  return {
    vault,
    index: new MockIndex(),
    // La capture fonctionne aussi dans un navigateur — seule l'écriture du
    // fichier échoue, et elle doit échouer bruyamment.
    audio: new CaptureAudio((chemin, octets) => vault.ecrireBinaire(chemin, octets)),
    transcriber: mockTranscriber,
    extractor: mockExtractor,
    shell: mockShell,
    runner: mockRunner,
    capture: mockCapture,
    calendrier: mockCalendrier,
  }
}
