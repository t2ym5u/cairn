/**
 * Embeddings through Ollama, in local (ADR-0005).
 *
 * The call goes through `plugin-http`, whose client lives on the Rust side:
 * the destination is constrained by the Tauri capabilities to
 * `localhost:11434`, outside the webview.
 *
 * Nothing leaves the machine. That is the whole point of choosing a local
 * model over an embedding API: the text of every note would otherwise be sent
 * to a third party, which no setting can take back.
 */
import { fetch as fetchTauri } from '@tauri-apps/plugin-http'
import { DisplayableError } from '../../../domain/errors'
import { load } from '../../../domain/settings'
import type { EmbedderPort } from '../../../ports'

const OLLAMA = 'http://localhost:11434'

/** Ollama caps a batch; a vault is indexed in slices. */
const LOT = 16

export class OllamaEmbedder implements EmbedderPort {
  get model(): string {
    return load().modeleEmbedding
  }

  async available(): Promise<boolean> {
    try {
      const r = await fetchTauri(`${OLLAMA}/api/tags`, { method: 'GET' })
      if (!r.ok) return false
      const corps = (await r.json()) as { models?: { name: string }[] }
      const names = (corps.models ?? []).map((m) => m.name)
      // Ollama answers `nomic-embed-text:latest` for `nomic-embed-text`.
      return names.some((n) => n === this.model || n.startsWith(`${this.model}:`))
    } catch {
      return false
    }
  }

  async plonger(textes: string[]): Promise<Float32Array[]> {
    const out: Float32Array[] = []
    for (let i = 0; i < textes.length; i += LOT) {
      out.push(...(await this.#batch(textes.slice(i, i + LOT))))
    }
    return out
  }

  async #batch(textes: string[]): Promise<Float32Array[]> {
    let r: Response
    try {
      r = await fetchTauri(`${OLLAMA}/api/embed`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: this.model, input: textes }),
      })
    } catch (e) {
      throw new DisplayableError('erreur.ollamaInjoignable', {
        detail: e instanceof Error ? e.message : String(e),
      })
    }
    if (!r.ok) {
      throw new DisplayableError('erreur.ollamaStatut', { statut: r.status })
    }

    const corps = (await r.json()) as { embeddings?: number[][] }
    const vectors = corps.embeddings ?? []
    // A batch coming back incomplete would misalign the vectors with their
    // notes: better to fail than to attribute a vector to the wrong note.
    if (vectors.length !== textes.length) {
      throw new DisplayableError('erreur.lotIncomplet', {
        expected: textes.length,
        recu: vectors.length,
      })
    }
    return vectors.map((v) => Float32Array.from(v))
  }
}
