/**
 * Complete fake adapter. Runs the interface without Tauri or Rust.
 *
 * Ports not wired up yet fail loudly rather than returning something made up:
 * a missing feature has to be visible.
 */
import type { Entity } from '../../domain/types'
import type {
  CalendarPort,
  CapturePort,
  Criterion,
  AggregateCriterion,
  Group,
  ExtractorPort,
  IndexPort,
  Platform,
  SearchHit,
  RunnerPort,
  ShellPort,
  TranscriberPort,
} from '../../ports'
import { AudioCapture } from '../../features/audio/adapters/capture'
import { MockVault } from './vault'
import { MockJournal } from '../../features/journal/adapters/journal-mock'
import { mockDiarizer } from '../../features/transcription/adapters/diarizer-mock'
import { ErreurAffichable } from '../../domain/errors'
import { nearest } from '../../features/semantic/domain/embedding'
import { mockEmbedder } from '../../features/semantic/adapters/embedder-mock'

const absent = (quoi: string) => (): never => {
  throw new ErreurAffichable('erreur.indisponibleEnFactice', { quoi })
}

/** In-memory index: substring matching instead of FTS5, enough to get going. */
class MockIndex implements IndexPort {
  #entities: Entity[] = []

  async utiliser() {
    this.#entities = []
  }

  async rebuild(entities: Entity[]) {
    this.#entities = entities
  }
  async majEntite(entity: Entity) {
    this.#entities = [...this.#entities.filter((e) => e.id !== entity.id), entity]
  }
  async without(id: string) {
    this.#entities = this.#entities.filter((e) => e.id !== id)
  }
  async chercher(criterion: Criterion): Promise<SearchHit[]> {
    const q = criterion.text?.toLowerCase().trim()
    let r = this.#entities
    if (criterion.types?.length) r = r.filter((e) => criterion.types!.includes(e.type))
    if (criterion.project)
      r = r.filter((e) => (e as { project?: string }).project === criterion.project)
    if (criterion.tags?.length)
      r = r.filter((e) => criterion.tags!.some((t) => e.tags.includes(t)))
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
      .slice(0, criterion.limite ?? 50)
      .map((entity) => ({ entity, score: entity.title.toLowerCase() === q ? 1 : 0.5 }))
  }
  async agreger(criterion: AggregateCriterion): Promise<Group[]> {
    const rows = (await this.chercher({ ...criterion, limite: 10_000 })).map(
      (r) => r.entity,
    )
    const buckets = new Map<string | null, number[]>()
    for (const e of rows) {
      const key = (e as unknown as Record<string, unknown>)[criterion.grouperPar]
      const k = key === undefined || key === null ? null : String(key)
      const raw = criterion.sur
        ? Number((e as unknown as Record<string, unknown>)[criterion.sur])
        : 1
      buckets.set(k, [...(buckets.get(k) ?? []), Number.isFinite(raw) ? raw : 0])
    }
    const reduire = (v: number[]): number => {
      switch (criterion.agregat ?? 'compte') {
        case 'somme':
          return v.reduce((a, b) => a + b, 0)
        case 'moyenne':
          return v.reduce((a, b) => a + b, 0) / v.length
        case 'min':
          return Math.min(...v)
        case 'max':
          return Math.max(...v)
        default:
          return v.length
      }
    }
    return [...buckets]
      .map(([key, v]) => ({ key, value: reduire(v) }))
      .sort((a, b) => b.value - a.value)
      .slice(0, criterion.limite ?? 100)
  }

  /** Les vectors du coffre factice, en mémoire : pas de SQLite à simuler. */
  readonly vectors = new Map<
    string,
    { vecteur: Float32Array; modele: string; maj: string }
  >()

  async majEmbedding(id: string, vecteur: Float32Array, modele: string, maj: string) {
    this.vectors.set(id, { vecteur, modele, maj })
  }

  async etatEmbeddings() {
    return Object.fromEntries(
      [...this.vectors].map(([id, v]) => [id, { modele: v.modele, maj: v.maj }]),
    )
  }

  async chercherSemantique(vecteur: Float32Array, limite = 20): Promise<SearchHit[]> {
    const voisins = nearest(
      vecteur,
      [...this.vectors].map(([id, v]) => ({ id, vecteur: v.vecteur })),
      limite,
    )
    const out: SearchHit[] = []
    for (const v of voisins) {
      const entity = this.#entities.find((e) => e.id === v.id)
      if (entity) out.push({ entity, score: v.score })
    }
    return out
  }
  async retroliens(id: string) {
    const nu = id.replace(/\.md$/i, '')
    return this.#entities.filter((e) => e.links.some((l) => l === id || l === nu))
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
  // A global shortcut does not exist in a browser: the absence is silent here,
  // since no user action depends on it.
  activate: async () => {},
  desactiver: async () => {},
}

const mockCalendar: CalendarPort = { recuperer: absent('Calendrier') }

export function createMockPlatform(): Platform {
  const vault = new MockVault()
  return {
    vault,
    index: new MockIndex(),
    // Capture works in a browser too — only writing the file fails, and it must
    // fail loudly.
    audio: new AudioCapture((path, octets) => vault.ecrireBinaire(path, octets)),
    transcriber: mockTranscriber,
    extractor: mockExtractor,
    shell: mockShell,
    runner: mockRunner,
    capture: mockCapture,
    calendrier: mockCalendar,
    journal: new MockJournal(),
    embedder: mockEmbedder,
    diarizer: mockDiarizer,
  }
}
