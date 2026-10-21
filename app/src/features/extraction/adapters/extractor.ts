/**
 * Extraction of actions and decisions: two engines behind one port (ADR-0004).
 *
 * Both outbound calls go through `plugin-http`, whose HTTP client lives on the
 * Rust side: no CORS, and the destination is constrained by the Tauri
 * capabilities to `api.anthropic.com` and `localhost:11434`. That restriction,
 * enforced outside the webview, is what protects the API key.
 */
import Anthropic from '@anthropic-ai/sdk'
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod'
import { fetch as fetchTauri } from '@tauri-apps/plugin-http'
import { Command } from '@tauri-apps/plugin-shell'
import { z } from 'zod'
import { CONSIGNE, normalise, SchemaExtraction } from '../domain/extraction'
import { load } from '../../../domain/settings'
import type { Extraction, ExtractorPort, MoteurExtraction } from '../../../ports'

const OLLAMA = 'http://localhost:11434'
const SERVICE_TROUSSEAU = 'personal-hub'
const COMPTE_TROUSSEAU = 'anthropic'

export const modeleOllama = (): string => load().modeleOllama

/**
 * Reads the API key from the macOS Keychain.
 *
 * Never in localStorage, never in a file: the vault is tracked in Git, and that
 * is where the real leak risk comes from (ADR-0004).
 *
 * Create it once with:
 * `security add-generic-password -s personal-hub -a anthropic -w <key>`
 */
export async function cleTrousseau(): Promise<string | null> {
  try {
    const r = await Command.create('security', [
      'find-generic-password', '-s', SERVICE_TROUSSEAU, '-a', COMPTE_TROUSSEAU, '-w',
    ]).execute()
    const key = r.stdout.trim()
    return r.code === 0 && key ? key : null
  } catch {
    return null
  }
}

/** Locally installed models; an empty list when Ollama does not answer. */
export async function modelesOllama(): Promise<string[]> {
  try {
    const r = await fetchTauri(`${OLLAMA}/api/tags`, { method: 'GET' })
    if (!r.ok) return []
    const corps = (await r.json()) as { models?: { name: string }[] }
    return (corps.models ?? []).map((m) => m.name)
  } catch {
    return []
  }
}

const invite = (transcription: string) =>
  `${CONSIGNE}\n\n--- TRANSCRIPTION ---\n${transcription}`

async function viaOllama(transcription: string): Promise<Extraction> {
  const template = modeleOllama()
  const r = await fetchTauri(`${OLLAMA}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: template,
      stream: false,
      // Ollama accepts a JSON schema to constrain its output: that is the only
      // way to get usable JSON out of a small model.
      format: z.toJSONSchema(SchemaExtraction),
      options: { temperature: 0 },
      messages: [{ role: 'user', content: invite(transcription) }],
    }),
  })
  if (!r.ok) {
    throw new Error(`Ollama a répondu ${r.status}. Vérifier qu'il tourne (ollama serve).`)
  }
  const corps = (await r.json()) as { message?: { content?: string } }
  const text = corps.message?.content ?? ''
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    throw new Error(
      `Le modèle « ${template} » n'a pas produit de JSON exploitable. ` +
        'Essayer un modèle plus grand, ou le moteur Claude.',
    )
  }
  return normalise(raw)
}

async function viaClaude(transcription: string): Promise<Extraction> {
  const apiKey = await cleTrousseau()
  if (!apiKey) {
    throw new Error(
      'Clé d\'API absente du Trousseau. L\'ajouter avec :\n' +
        `security add-generic-password -s ${SERVICE_TROUSSEAU} -a ${COMPTE_TROUSSEAU} -w <clé>`,
    )
  }

  const client = new Anthropic({
    apiKey,
    // Tauri's fetch goes through the Rust HTTP client: no CORS, and the
    // destination stays constrained by the capabilities.
    fetch: fetchTauri as unknown as typeof globalThis.fetch,
    dangerouslyAllowBrowser: true,
  })

  const reponse = await client.beta.messages.parse({
    model: 'claude-opus-5',
    max_tokens: 16000,
    thinking: { type: 'adaptive' },
    // Server-side fallback: a meeting transcript can trip a safety classifier,
    // and a refusal would leave the user with nothing.
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    messages: [{ role: 'user', content: invite(transcription) }],
    output_config: { format: betaZodOutputFormat(SchemaExtraction) },
  })

  if (reponse.stop_reason === 'refusal') {
    throw new Error(
      'La requête a été déclinée par les classificateurs de sécurité. ' +
        'Le moteur local Ollama reste utilisable.',
    )
  }
  if (!reponse.parsed_output) {
    throw new Error("Réponse de Claude non conforme au schéma d'extraction.")
  }
  return normalise(reponse.parsed_output)
}

export class Extracteur implements ExtractorPort {
  async moteursDisponibles(): Promise<MoteurExtraction[]> {
    const [key, templates] = await Promise.all([cleTrousseau(), modelesOllama()])
    const moteurs: MoteurExtraction[] = []
    if (templates.length) moteurs.push('ollama')
    if (key) moteurs.push('claude')
    return moteurs
  }

  async extraire(transcription: string, moteur: MoteurExtraction): Promise<Extraction> {
    const text = transcription.trim()
    if (!text) throw new Error('Transcription vide.')
    return moteur === 'claude' ? viaClaude(text) : viaOllama(text)
  }
}
