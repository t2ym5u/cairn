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
import { INSTRUCTION, normalise, ExtractionSchema } from '../domain/extraction'
import {
  DisplayableError,
  type Extraction,
  type ExtractionEngine,
  type ExtractorPort,
  load,
} from '../../api'

const OLLAMA = 'http://localhost:11434'
const KEYCHAIN_SERVICE = 'personal-hub'
const KEYCHAIN_ACCOUNT = 'anthropic'

export const ollamaModel = (): string => load().ollamaModel

/**
 * Reads the API key from the macOS Keychain.
 *
 * Never in localStorage, never in a file: the vault is tracked in Git, and that
 * is where the real leak risk comes from (ADR-0004).
 *
 * Create it once with:
 * `security add-generic-password -s personal-hub -a anthropic -w <key>`
 */
export async function keychainKey(): Promise<string | null> {
  try {
    const r = await Command.create('security', [
      'find-generic-password',
      '-s',
      KEYCHAIN_SERVICE,
      '-a',
      KEYCHAIN_ACCOUNT,
      '-w',
    ]).execute()
    const key = r.stdout.trim()
    return r.code === 0 && key ? key : null
  } catch {
    return null
  }
}

/** Locally installed models; an empty list when Ollama does not answer. */
export async function ollamaModels(): Promise<string[]> {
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
  `${INSTRUCTION}\n\n--- TRANSCRIPTION ---\n${transcription}`

async function viaOllama(transcription: string): Promise<Extraction> {
  const template = ollamaModel()
  const r = await fetchTauri(`${OLLAMA}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: template,
      stream: false,
      // Ollama accepts a JSON schema to constrain its output: that is the only
      // way to get usable JSON out of a small model.
      format: z.toJSONSchema(ExtractionSchema),
      options: { temperature: 0 },
      messages: [{ role: 'user', content: invite(transcription) }],
    }),
  })
  if (!r.ok) {
    throw new DisplayableError('error.ollamaStatus', { statut: r.status })
  }
  const corps = (await r.json()) as { message?: { content?: string } }
  const text = corps.message?.content ?? ''
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    throw new DisplayableError('error.unusableJson', { model: template })
  }
  return normalise(raw)
}

async function viaClaude(transcription: string): Promise<Extraction> {
  const apiKey = await keychainKey()
  if (!apiKey) {
    throw new DisplayableError('error.apiKeyMissing', {
      service: KEYCHAIN_SERVICE,
      compte: KEYCHAIN_ACCOUNT,
    })
  }

  const client = new Anthropic({
    apiKey,
    // Tauri's fetch goes through the Rust HTTP client: no CORS, and the
    // destination stays constrained by the capabilities.
    fetch: fetchTauri as unknown as typeof globalThis.fetch,
    dangerouslyAllowBrowser: true,
  })

  const reponse = await client.beta.messages.parse({
    model: 'claude-opus-5-5',
    max_tokens: 16000,
    thinking: { type: 'adaptive' },
    // Server-side fallback: a meeting transcript can trip a safety classifier,
    // and a refusal would leave the user with nothing.
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    messages: [{ role: 'user', content: invite(transcription) }],
    // Opus 5.5 defaults to `medium`; a meeting read for commitments is worth more.
    output_config: {
      effort: 'high',
      format: betaZodOutputFormat(ExtractionSchema),
    },
  })

  if (reponse.stop_reason === 'refusal') {
    throw new DisplayableError('error.requestDeclined')
  }
  if (!reponse.parsed_output) {
    throw new DisplayableError('error.responseOffSchema')
  }
  return normalise(reponse.parsed_output)
}

export class Extractor implements ExtractorPort {
  async moteursDisponibles(): Promise<ExtractionEngine[]> {
    const [key, templates] = await Promise.all([keychainKey(), ollamaModels()])
    const engines: ExtractionEngine[] = []
    if (templates.length) engines.push('ollama')
    if (key) engines.push('claude')
    return engines
  }

  async extract(transcription: string, engine: ExtractionEngine): Promise<Extraction> {
    const text = transcription.trim()
    if (!text) throw new DisplayableError('error.emptyTranscript')
    return engine === 'claude' ? viaClaude(text) : viaOllama(text)
  }
}
