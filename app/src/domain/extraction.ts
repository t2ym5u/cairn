/**
 * Schéma et consigne d'extraction, partagés par les deux moteurs (ADR-0004).
 *
 * Le schéma sert de sortie structurée côté Claude **et** de validation côté
 * Ollama : un petit modèle local produit souvent du JSON approximatif, et il
 * vaut mieux un échec net qu'une action inventée.
 */
import { z } from 'zod'
import type { Extraction } from '../ports'

export const SchemaExtraction = z.object({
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
          .describe("Date AAAA-MM-JJ si elle est dite explicitement, chaîne vide sinon."),
        assigneA: z.string().describe("Nom de la personne responsable, chaîne vide si non dit."),
      }),
    )
    .describe('Engagements concrets pris pendant la réunion.'),
  decisions: z
    .array(
      z.object({
        title: z.string().describe('La décision en une phrase.'),
        context: z.string().describe('Pourquoi la question se posait.'),
        choice: z.string().describe('Ce qui a été retenu.'),
        consequences: z.string().describe('Ce que cela implique, chaîne vide si non dit.'),
      }),
    )
    .describe('Arbitrages tranchés pendant la réunion.'),
})

export const CONSIGNE = `Tu analyses la transcription d'une réunion, produite automatiquement et donc imparfaite : coupures de parole, mots mal transcrits, hésitations.

Extrais uniquement ce qui est réellement dit.

- Une action est un engagement concret. « il faudrait peut-être regarder » n'en est pas un.
- Une décision est un arbitrage tranché. Une option évoquée sans conclusion n'en est pas une.
- N'invente aucune date ni aucun nom. Si l'information n'est pas dite, laisse la chaîne vide.
- Si la transcription ne contient ni action ni décision, rends des listes vides plutôt que de remplir.

Réponds en français.`

/**
 * Valide une réponse brute contre le schéma et la normalise.
 *
 * Les chaînes vides deviennent `undefined` : le modèle est contraint de
 * toujours produire le champ, mais l'absence doit rester une absence en aval.
 */
export function normaliser(brut: unknown): Extraction {
  const v = SchemaExtraction.parse(brut)
  const vide = (s: string) => (s.trim() ? s.trim() : undefined)
  return {
    resume: v.resume.trim(),
    participants: v.participants.map((p) => p.trim()).filter(Boolean),
    actions: v.actions
      .filter((a) => a.titre.trim())
      .map((a) => ({
        titre: a.titre.trim(),
        echeance: vide(a.echeance),
        assigneA: vide(a.assigneA),
      })),
    decisions: v.decisions
      .filter((d) => d.titre.trim())
      .map((d) => ({
        titre: d.titre.trim(),
        contexte: d.contexte.trim(),
        choix: d.choix.trim(),
        consequences: d.consequences.trim(),
      })),
  }
}

/** Rend l'extraction en Markdown, inséré dans la note sous un title dédié. */
export function versMarkdown(e: Extraction): string {
  const lignes: string[] = ['### Résumé', '', e.resume, '']
  if (e.participants.length) {
    lignes.push('### Participants', '', e.participants.map((p) => `- ${p}`).join('\n'), '')
  }
  if (e.actions.length) {
    lignes.push('### Actions', '')
    for (const a of e.actions) {
      const suffixe = [a.assigneA, a.due].filter(Boolean).join(' · ')
      lignes.push(`- [ ] ${a.titre}${suffixe ? ` — *${suffixe}*` : ''}`)
    }
    lignes.push('')
  }
  if (e.decisions.length) {
    lignes.push('### Décisions', '')
    for (const d of e.decisions) {
      lignes.push(`- **${d.titre}**`)
      if (d.context) lignes.push(`  - Contexte : ${d.contexte}`)
      if (d.choice) lignes.push(`  - Choix : ${d.choix}`)
      if (d.consequences) lignes.push(`  - Conséquences : ${d.consequences}`)
    }
    lignes.push('')
  }
  return lignes.join('\n').trimEnd()
}
