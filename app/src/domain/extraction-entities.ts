/**
 * Transformation d'une extraction en **vraies entités** du coffre.
 *
 * Sans cette étape, les actions d'une réunion restent du Markdown : elles
 * n'entrent dans aucun indicateur, ni « actions ouvertes », ni « sans
 * échéance ». Le chemin « j'enregistre une réunion » → « mon tableau de bord
 * le sait » s'arrêtait là.
 *
 * Rien n'est créé automatiquement : on **propose**, l'utilisateur relit. Un
 * modèle ne doit pas peupler un coffre sans relecture.
 */
import type { Extraction } from '../ports'
import { isAction, isDecision, type Entity, type Meeting } from './types'

/** Comparaison tolérante : casse, accents et espaces ne distinguent pas deux titres. */
export const normaliserTitre = (brut: string): string =>
  brut
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

export interface EsquisseAction {
  genre: 'action'
  title: string
  due?: string
  assigneA?: string
  /** Vrai si une entité équivalente est déjà rattachée à cette réunion. */
  deja: boolean
}

export interface EsquisseDecision {
  genre: 'decision'
  title: string
  context: string
  choice: string
  consequences: string
  deja: boolean
}

export type Esquisse = EsquisseAction | EsquisseDecision

/**
 * Propose les entités à créer depuis une extraction.
 *
 * Les doublons ne sont pas écartés mais **marqués** : rejouer une extraction
 * ne doit ni dupliquer en silence, ni masquer ce que le modèle a trouvé.
 */
export function proposer(
  extraction: Extraction,
  meeting: Meeting,
  entites: Entity[],
): Esquisse[] {
  const dejaActions = new Set(
    entites
      .filter(isAction)
      .filter((a) => a.meeting === meeting.id)
      .map((a) => normaliserTitre(a.title)),
  )
  const dejaDecisions = new Set(
    entites
      .filter(isDecision)
      .filter((d) => d.meeting === meeting.id)
      .map((d) => normaliserTitre(d.title)),
  )

  const actions: Esquisse[] = extraction.actions
    .filter((a) => a.title.trim())
    .map((a) => ({
      genre: 'action',
      title: a.title.trim(),
      due: a.due,
      assigneA: a.assigneA,
      deja: dejaActions.has(normaliserTitre(a.title)),
    }))

  const decisions: Esquisse[] = extraction.decisions
    .filter((d) => d.title.trim())
    .map((d) => ({
      genre: 'decision',
      title: d.title.trim(),
      context: d.context,
      choice: d.choice,
      consequences: d.consequences,
      deja: dejaDecisions.has(normaliserTitre(d.title)),
    }))

  return [...actions, ...decisions]
}

/**
 * Corps d'une action issue d'une réunion.
 *
 * `assigneA` y figure en texte plutôt qu'en champ : le modèle de données reste
 * mono-utilisateur, et un nom extrait d'une transcription est trop incertain
 * pour devenir une référence vers une entité `personne`.
 */
export function corpsAction(esquisse: EsquisseAction, meeting: Meeting): string {
  const lignes: string[] = []
  if (esquisse.assigneA) lignes.push(`Assigné à : ${esquisse.assigneA}`, '')
  lignes.push(`Issu de [[${meeting.id.replace(/\.md$/i, '')}]].`)
  return `${lignes.join('\n')}\n`
}
