/**
 * Extraction schema and prompt, shared by both engines (ADR-0004).
 *
 * The schema serves as structured output on the Claude side **and** as
 * validation on the Ollama side: a small local model often produces loose JSON,
 * and a clean failure beats an invented action.
 */
import { z } from 'zod'
import type { Extraction } from '../../../ports'

/**
 * **The prompt stays French, and that is deliberate.**
 *
 * These strings are not code and not interface text: they are what is sent to
 * the model, and they steer the extraction of a French-language meeting. The
 * last line asks the model to answer in French, so the actions and decisions
 * it writes land in the vault in the language of the meeting. Translating them
 * would not rename anything — it would change what the model produces.
 *
 * Following the transcription language here is a feature, not a rename, and it
 * belongs with the language detection that `features/transcription` already
 * carries.
 */
export const ExtractionSchema = z.object({
  resume: z.string().describe('Résumé de la réunion en 3 à 5 phrases.'),
  participants: z
    .array(z.string())
    .describe('Noms des personnes qui ont parlé ou sont citées comme présentes.'),
  actions: z
    .array(
      z.object({
        title: z.string().describe("Formulation à l'infinitif, une seule action."),
        due: z
          .string()
          .describe('Date AAAA-MM-JJ si elle est dite explicitement, chaîne vide sinon.'),
        assigneA: z
          .string()
          .describe('Nom de la personne responsable, chaîne vide si non dit.'),
      }),
    )
    .describe('Engagements concrets pris pendant la réunion.'),
  decisions: z
    .array(
      z.object({
        title: z.string().describe('La décision en une phrase.'),
        context: z.string().describe('Pourquoi la question se posait.'),
        choice: z.string().describe('Ce qui a été retenu.'),
        consequences: z
          .string()
          .describe('Ce que cela implique, chaîne vide si non dit.'),
      }),
    )
    .describe('Arbitrages tranchés pendant la réunion.'),
})

export const INSTRUCTION = `Tu analyses la transcription d'une réunion, produite automatiquement et donc imparfaite : coupures de parole, mots mal transcrits, hésitations.

Extrais uniquement ce qui est réellement dit.

- Une action est un engagement concret. « il faudrait peut-être regarder » n'en est pas un.
- Une décision est un arbitrage tranché. Une option évoquée sans conclusion n'en est pas une.
- N'invente aucune date ni aucun nom. Si l'information n'est pas dite, laisse la chaîne vide.
- Si la transcription ne contient ni action ni décision, rends des listes vides plutôt que de remplir.

Réponds en français.`

/**
 * Validates a raw answer against the schema and normalises it.
 *
 * Empty strings become `undefined`: the model is forced to always emit the
 * field, but an absence must stay an absence downstream.
 */
export function normalise(raw: unknown): Extraction {
  const v = ExtractionSchema.parse(raw)
  const empty = (s: string) => (s.trim() ? s.trim() : undefined)
  return {
    resume: v.resume.trim(),
    participants: v.participants.map((p) => p.trim()).filter(Boolean),
    actions: v.actions
      .filter((a) => a.title.trim())
      .map((a) => ({
        title: a.title.trim(),
        due: empty(a.due),
        assigneA: empty(a.assigneA),
      })),
    decisions: v.decisions
      .filter((d) => d.title.trim())
      .map((d) => ({
        title: d.title.trim(),
        context: d.context.trim(),
        choice: d.choice.trim(),
        consequences: d.consequences.trim(),
      })),
  }
}

/** Renders the extraction as Markdown, inserted under a heading of its own. */
export function toMarkdown(e: Extraction): string {
  const rows: string[] = ['### Résumé', '', e.resume, '']
  if (e.participants.length) {
    rows.push('### Participants', '', e.participants.map((p) => `- ${p}`).join('\n'), '')
  }
  if (e.actions.length) {
    rows.push('### Actions', '')
    for (const a of e.actions) {
      const suffixe = [a.assigneA, a.due].filter(Boolean).join(' · ')
      rows.push(`- [ ] ${a.title}${suffixe ? ` — *${suffixe}*` : ''}`)
    }
    rows.push('')
  }
  if (e.decisions.length) {
    rows.push('### Décisions', '')
    for (const d of e.decisions) {
      rows.push(`- **${d.title}**`)
      if (d.context) rows.push(`  - Contexte : ${d.context}`)
      if (d.choice) rows.push(`  - Choix : ${d.choice}`)
      if (d.consequences) rows.push(`  - Conséquences : ${d.consequences}`)
    }
    rows.push('')
  }
  return rows.join('\n').trimEnd()
}
