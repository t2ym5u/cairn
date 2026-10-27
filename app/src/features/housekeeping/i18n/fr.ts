/**
 * Messages de « housekeeping », en français.
 */
import type { Messages } from '../../../domain/i18n'

const fr: Messages = {
  'housekeeping.label': 'Entretien du coffre',
  'housekeeping.description':
    'Range ce qui est réglé depuis longtemps, et liste les pièces jointes que plus aucune note ne cite.',
  'housekeeping.titre': 'Entretien du coffre',
  'housekeeping.intro':
    'Des propositions, jamais des gestes faits tout seuls. Archiver déplace des fichiers, supprimer les retire : ce sont les deux opérations qu’il serait le plus grave de se tromper en silence.',
  'housekeeping.aArchiver': 'À ranger',
  'housekeeping.aArchiverAide':
    'Projets et actions réglés, et sans modification depuis {jours} jours. Archiver déplace la note sous `archive/` — Obsidian la voit toujours, Git la suit toujours.',
  'housekeeping.rienAArchiver':
    'Rien à ranger : tout ce qui est réglé est encore récent.',
  'housekeeping.toutRetenir': 'tout retenir',
  'housekeeping.archiver': 'Archiver {n} note | Archiver {n} notes',
  'housekeeping.laissesEnPlan':
    '{n} action vivante est rattachée à ce qui part. | {n} actions vivantes sont rattachées à ce qui part.',
  'housekeeping.orphelins': 'Pièces jointes orphelines',
  'housekeeping.orphelinsAide':
    'Plus aucune note ne les cite. Rien n’est supprimé tout seul : un fichier peut être cité hors du coffre, ou gardé exprès — et une pièce jointe supprimée par erreur ne se retrouve pas depuis la note qui ne la mentionne plus.',
  'housekeeping.rienDOrphelin': 'Aucune pièce jointe orpheline.',
  'housekeeping.supprimer': 'Supprimer {n} fichier | Supprimer {n} fichiers',
}

export default fr
