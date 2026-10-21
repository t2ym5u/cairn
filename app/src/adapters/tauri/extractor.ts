/**
 * Extraction des actions et décisions : deux moteurs derrière un port (ADR-0004).
 *
 * Les deux appels sortants passent par `plugin-http`, dont le client HTTP vit
 * côté Rust : pas de CORS, et la destination est contrainte par les capacités
 * Tauri à `api.anthropic.com` et `localhost:11434`. C'est cette restriction,
 * appliquée hors du webview, qui protège la clé d'API.
 */
import Anthropic from '@anthropic-ai/sdk'
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod'
import { fetch as fetchTauri } from '@tauri-apps/plugin-http'
import { Command } from '@tauri-apps/plugin-shell'
import { z } from 'zod'
import { CONSIGNE, normaliser, SchemaExtraction } from '../../domain/extraction'
import { charger } from '../../domain/settings'
import type { Extraction, ExtractorPort, MoteurExtraction } from '../../ports'

const OLLAMA = 'http://localhost:11434'
const SERVICE_TROUSSEAU = 'personal-hub'
const COMPTE_TROUSSEAU = 'anthropic'

export const modeleOllama = (): string => charger().modeleOllama

/**
 * Lit la clé d'API dans le Trousseau macOS.
 *
 * Jamais dans localStorage ni dans un fichier : le coffre est versionné en Git,
 * et c'est de là que vient le vrai risque de fuite (ADR-0004).
 *
 * À créer une fois :
 * `security add-generic-password -s personal-hub -a anthropic -w <clé>`
 */
export async function cleTrousseau(): Promise<string | null> {
  try {
    const r = await Command.create('security', [
      'find-generic-password', '-s', SERVICE_TROUSSEAU, '-a', COMPTE_TROUSSEAU, '-w',
    ]).execute()
    const cle = r.stdout.trim()
    return r.code === 0 && cle ? cle : null
  } catch {
    return null
  }
}

/** Les modèles installés localement, liste vide si Ollama ne répond pas. */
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
  const modele = modeleOllama()
  const r = await fetchTauri(`${OLLAMA}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: modele,
      stream: false,
      // Ollama accepte un schéma JSON pour contraindre la sortie : c'est le
      // seul moyen d'obtenir du JSON exploitable d'un petit modèle.
      format: z.toJSONSchema(SchemaExtraction),
      options: { temperature: 0 },
      messages: [{ role: 'user', content: invite(transcription) }],
    }),
  })
  if (!r.ok) {
    throw new Error(`Ollama a répondu ${r.status}. Vérifier qu'il tourne (ollama serve).`)
  }
  const corps = (await r.json()) as { message?: { content?: string } }
  const texte = corps.message?.content ?? ''
  let brut: unknown
  try {
    brut = JSON.parse(texte)
  } catch {
    throw new Error(
      `Le modèle « ${modele} » n'a pas produit de JSON exploitable. ` +
        'Essayer un modèle plus grand, ou le moteur Claude.',
    )
  }
  return normaliser(brut)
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
    // Le fetch de Tauri passe par le client HTTP Rust : pas de CORS, et la
    // destination reste contrainte par les capacités.
    fetch: fetchTauri as unknown as typeof globalThis.fetch,
    dangerouslyAllowBrowser: true,
  })

  const reponse = await client.beta.messages.parse({
    model: 'claude-opus-5',
    max_tokens: 16000,
    thinking: { type: 'adaptive' },
    // Repli serveur : une transcription de réunion peut déclencher un
    // classificateur, et un refus laisserait l'utilisateur sans résultat.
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
  return normaliser(reponse.parsed_output)
}

export class Extracteur implements ExtractorPort {
  async moteursDisponibles(): Promise<MoteurExtraction[]> {
    const [cle, modeles] = await Promise.all([cleTrousseau(), modelesOllama()])
    const moteurs: MoteurExtraction[] = []
    if (modeles.length) moteurs.push('ollama')
    if (cle) moteurs.push('claude')
    return moteurs
  }

  async extraire(transcription: string, moteur: MoteurExtraction): Promise<Extraction> {
    const texte = transcription.trim()
    if (!texte) throw new Error('Transcription vide.')
    return moteur === 'claude' ? viaClaude(texte) : viaOllama(texte)
  }
}
