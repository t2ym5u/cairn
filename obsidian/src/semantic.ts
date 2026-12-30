/**
 * Search by meaning: Ollama vectors, cosine in TypeScript (ADR-0005).
 *
 * Nothing leaves the machine — the reason for a local model over an embedding
 * API. Vectors are a cache: they live in Cairn's data folder outside the vault,
 * keyed by note, model and modification day, and are recomputed only for the
 * notes that changed. A search first brings the stale ones up to date, so it
 * never needs a separate « index now » step to be right.
 */
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { type App, Notice, requestUrl, SuggestModal, TFile } from 'obsidian'
import {
  DisplayableError,
  type Entity,
  messageOf,
  nearest,
  textToIndex,
  toEmbed,
  type Translator,
} from './core'
import { dataDir } from './node/datadir'
import type { EntityStore } from './store'

const OLLAMA = 'http://localhost:11434'
const FILE = 'vecteurs.json'

interface Stored {
  model: string
  maj: string
  /** Float32 vector, base64 — a tenth of the size of a JSON number list. */
  v: string
}

export const encode = (v: Float32Array): string =>
  Buffer.from(v.buffer, v.byteOffset, v.byteLength).toString('base64')

export function decode(s: string): Float32Array {
  const b = Buffer.from(s, 'base64')
  return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength))
}

async function embed(model: string, texts: string[]): Promise<Float32Array[]> {
  let r: Awaited<ReturnType<typeof requestUrl>>
  try {
    r = await requestUrl({
      url: `${OLLAMA}/api/embed`,
      method: 'POST',
      contentType: 'application/json',
      body: JSON.stringify({ model, input: texts }),
      throw: false,
    })
  } catch (e) {
    throw new DisplayableError('error.ollamaUnreachable', { detail: String(e) })
  }
  if (r.status !== 200)
    throw new DisplayableError('error.ollamaStatus', { statut: r.status })
  const vectors = (r.json as { embeddings?: number[][] }).embeddings ?? []
  // A short batch would pin vectors on the wrong notes: fail instead.
  if (vectors.length !== texts.length) {
    throw new DisplayableError('error.incompleteBatch', {
      expected: texts.length,
      recu: vectors.length,
    })
  }
  return vectors.map((v) => Float32Array.from(v))
}

export class Semantic {
  #store: EntityStore
  #root: () => string
  #model: () => string
  #cache: Record<string, Stored> | null = null

  constructor(store: EntityStore, vaultRoot: () => string, model: () => string) {
    this.#store = store
    this.#root = vaultRoot
    this.#model = model
  }

  async #path(): Promise<string> {
    return join(await dataDir(this.#root()), FILE)
  }

  async #load(): Promise<Record<string, Stored>> {
    if (this.#cache) return this.#cache
    try {
      this.#cache = JSON.parse(await readFile(await this.#path(), 'utf8')) as Record<
        string,
        Stored
      >
    } catch {
      this.#cache = {}
    }
    return this.#cache
  }

  /** Brings stale vectors up to date. Returns how many were computed. */
  async refresh(
    entities: Entity[],
    progress?: (done: number, total: number) => void,
  ): Promise<number> {
    const model = this.#model()
    const stored = await this.#load()
    const meta = Object.fromEntries(
      Object.entries(stored).map(([id, s]) => [id, { model: s.model, maj: s.maj }]),
    )
    const todo = toEmbed(entities, meta, model)
    // Notes that left the vault leave the cache too.
    const ids = new Set(entities.map((e) => e.id))
    for (const id of Object.keys(stored)) if (!ids.has(id)) delete stored[id]
    for (let i = 0; i < todo.length; i += 16) {
      const slice = todo.slice(i, i + 16)
      const vectors = await embed(model, slice.map(textToIndex))
      slice.forEach((e, k) => {
        stored[e.id] = { model, maj: e.modified, v: encode(vectors[k]) }
      })
      progress?.(Math.min(i + 16, todo.length), todo.length)
    }
    await writeFile(await this.#path(), JSON.stringify(stored))
    return todo.length
  }

  async search(query: string, limit = 15): Promise<{ id: string; score: number }[]> {
    const entities = await this.#store.all()
    await this.refresh(entities)
    const [q] = await embed(this.#model(), [query])
    return this.#rank(q, null, limit)
  }

  /** Notes closest to `id`, from its stored vector; `null` when it has none yet. */
  async near(id: string, limit = 8): Promise<{ id: string; score: number }[] | null> {
    const stored = await this.#load()
    const own = stored[id]
    if (!own || own.model !== this.#model()) return null
    return this.#rank(decode(own.v), id, limit)
  }

  async #rank(q: Float32Array, except: string | null, limit: number) {
    const model = this.#model()
    const stored = await this.#load()
    const candidates = Object.entries(stored)
      .filter(([id, s]) => id !== except && s.model === model)
      .map(([id, s]) => ({ id, vecteur: decode(s.v) }))
    // `nearest` keeps the application's relevance threshold.
    return nearest(q, candidates, limit).map((n) => ({ id: n.id, score: n.score }))
  }
}

/** Search by meaning, from the palette: type, wait a beat, pick. */
export class MeaningSearch extends SuggestModal<{ id: string; score: number }> {
  #semantic: Semantic
  #t: Translator
  #timer = 0
  #last: { id: string; score: number }[] = []

  constructor(app: App, t: Translator, semantic: Semantic) {
    super(app)
    this.#semantic = semantic
    this.#t = t
    this.setPlaceholder(t('cairn.semantic.placeholder'))
  }

  // Each keystroke would be a call to the model: wait for a pause instead.
  getSuggestions(query: string): Promise<{ id: string; score: number }[]> {
    window.clearTimeout(this.#timer)
    if (query.trim().length < 3) return Promise.resolve([])
    return new Promise((resolve) => {
      this.#timer = window.setTimeout(async () => {
        try {
          this.#last = await this.#semantic.search(query)
        } catch (e) {
          new Notice(messageOf(e, this.#t), 8000)
        }
        resolve(this.#last)
      }, 400)
    })
  }

  renderSuggestion(hit: { id: string; score: number }, el: HTMLElement): void {
    el.createDiv({ text: hit.id.replace(/\.md$/, '') })
    el.createDiv({ text: `${Math.round(hit.score * 100)} %`, cls: 'cairn-muted' })
  }

  onChooseSuggestion(hit: { id: string; score: number }): void {
    const file = this.app.vault.getAbstractFileByPath(hit.id)
    if (file instanceof TFile) void this.app.workspace.getLeaf(false).openFile(file)
  }
}
