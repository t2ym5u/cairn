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
import { estAction, estDecision, type Entite, type Reunion } from './types'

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
  titre: string
  echeance?: string
  assigneA?: string
  /** Vrai si une entité équivalente est déjà rattachée à cette réunion. */
  deja: boolean
}

export interface EsquisseDecision {
  genre: 'decision'
  titre: string
  contexte: string
  choix: string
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
  reunion: Reunion,
  entites: Entite[],
): Esquisse[] {
  const dejaActions = new Set(
    entites
      .filter(estAction)
      .filter((a) => a.reunion === reunion.id)
      .map((a) => normaliserTitre(a.titre)),
  )
  const dejaDecisions = new Set(
    entites
      .filter(estDecision)
      .filter((d) => d.reunion === reunion.id)
      .map((d) => normaliserTitre(d.titre)),
  )

  const actions: Esquisse[] = extraction.actions
    .filter((a) => a.titre.trim())
    .map((a) => ({
      genre: 'action',
      titre: a.titre.trim(),
      echeance: a.echeance,
      assigneA: a.assigneA,
      deja: dejaActions.has(normaliserTitre(a.titre)),
    }))

  const decisions: Esquisse[] = extraction.decisions
    .filter((d) => d.titre.trim())
    .map((d) => ({
      genre: 'decision',
      titre: d.titre.trim(),
      contexte: d.contexte,
      choix: d.choix,
      consequences: d.consequences,
      deja: dejaDecisions.has(normaliserTitre(d.titre)),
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
export function corpsAction(esquisse: EsquisseAction, reunion: Reunion): string {
  const lignes: string[] = []
  if (esquisse.assigneA) lignes.push(`Assigné à : ${esquisse.assigneA}`, '')
  lignes.push(`Issu de [[${reunion.id.replace(/\.md$/i, '')}]].`)
  return `${lignes.join('\n')}\n`
}
