/**
 * Extraction of actions and decisions: two engines, one schema (ADR-0004).
 *
 * Ollama goes through Obsidian's `requestUrl`, which is not subject to CORS.
 * Claude goes through the official SDK; its key never leaves the macOS
 * Keychain except to be sent to the API — never in the settings, never in the
 * vault, which is under Git.
 *
 * `security add-generic-password -s personal-hub -a anthropic -w <key>`
 */
import Anthropic from '@anthropic-ai/sdk'
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod'
import { requestUrl } from 'obsidian'
import { z } from 'zod'
import {
  DisplayableError,
  type Extraction,
  type ExtractionEngine,
  ExtractionSchema,
  INSTRUCTION,
  normaliseExtraction,
} from '../core'
import { run } from '../node/process'

const OLLAMA = 'http://localhost:11434'
// The Keychain entry keeps the project's original name: renaming it would mean
// recreating the existing entry (CLAUDE.md).
const KEYCHAIN_SERVICE = 'personal-hub'
const KEYCHAIN_ACCOUNT = 'anthropic'

export async function keychainKey(): Promise<string | null> {
  try {
    const r = await run('security', [
      'find-generic-password',
      '-s',
      KEYCHAIN_SERVICE,
      '-a',
      KEYCHAIN_ACCOUNT,
      '-w',
    ])
    const key = r.stdout.trim()
    return r.code === 0 && key ? key : null
  } catch {
    return null
  }
}

export async function ollamaModels(): Promise<string[]> {
  try {
    const r = await requestUrl({ url: `${OLLAMA}/api/tags`, throw: false })
    if (r.status !== 200) return []
    return ((r.json as { models?: { name: string }[] }).models ?? []).map((m) => m.name)
  } catch {
    return []
  }
}

export async function availableEngines(): Promise<ExtractionEngine[]> {
  const [key, models] = await Promise.all([keychainKey(), ollamaModels()])
  const engines: ExtractionEngine[] = []
  if (models.length) engines.push('ollama')
  if (key) engines.push('claude')
  return engines
}

const prompt = (transcript: string) =>
  `${INSTRUCTION}\n\n--- TRANSCRIPTION ---\n${transcript}`

async function viaOllama(transcript: string, model: string): Promise<Extraction> {
  const r = await requestUrl({
    url: `${OLLAMA}/api/chat`,
    method: 'POST',
    contentType: 'application/json',
    throw: false,
    body: JSON.stringify({
      model,
      stream: false,
      // A JSON schema constrains the output: the only way to get usable JSON
      // out of a small model.
      format: z.toJSONSchema(ExtractionSchema),
      options: { temperature: 0 },
      messages: [{ role: 'user', content: prompt(transcript) }],
    }),
  })
  if (r.status !== 200)
    throw new DisplayableError('error.ollamaStatus', { statut: r.status })
  const text = (r.json as { message?: { content?: string } }).message?.content ?? ''
  try {
    return normaliseExtraction(JSON.parse(text))
  } catch {
    throw new DisplayableError('error.unusableJson', { model })
  }
}

async function viaClaude(transcript: string): Promise<Extraction> {
  const apiKey = await keychainKey()
  if (!apiKey) {
    throw new DisplayableError('error.apiKeyMissing', {
      service: KEYCHAIN_SERVICE,
      compte: KEYCHAIN_ACCOUNT,
    })
  }
  // Obsidian's renderer is a browser as far as the SDK can tell; the key is
  // the user's own, on their own machine, which is the case the flag is for.
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true })

  const response = await client.beta.messages.parse({
    model: 'claude-opus-5-5',
    max_tokens: 16000,
    thinking: { type: 'adaptive' },
    // Opus 5.5 defaults to `medium`; a meeting read for commitments is worth more.
    output_config: { effort: 'high', format: betaZodOutputFormat(ExtractionSchema) },
    // A meeting transcript can trip a safety classifier; a refusal would leave
    // the user with nothing, so the server retries on a fallback model.
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    messages: [{ role: 'user', content: prompt(transcript) }],
  })

  if (response.stop_reason === 'refusal')
    throw new DisplayableError('error.requestDeclined')
  if (!response.parsed_output) throw new DisplayableError('error.responseOffSchema')
  return normaliseExtraction(response.parsed_output)
}

export async function extract(
  transcript: string,
  engine: ExtractionEngine,
  ollamaModel: string,
): Promise<Extraction> {
  const text = transcript.trim()
  if (!text) throw new DisplayableError('error.emptyTranscript')
  return engine === 'claude' ? viaClaude(text) : viaOllama(text, ollamaModel)
}
