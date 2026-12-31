/**
 * Messages for « housekeeping », in French.
 *
 * They live here and not in the global catalogue: a feature carries its
 * strings the way it carries its domain and its adapters. Removing it takes
 * them with it; no core file keeps a trace.
 */
import type { Messages } from '../../api'

const fr: Messages = {
  'housekeeping.label': 'Entretien du coffre',
  'housekeeping.description':
    'Range ce qui est réglé depuis longtemps, et liste les pièces jointes que plus aucune note ne cite.',
  'housekeeping.title': 'Entretien du coffre',
  'housekeeping.intro':
    'Des propositions, jamais des gestes faits tout seuls. Archiver déplace des fichiers, supprimer les retire : ce sont les deux opérations qu’il serait le plus grave de se tromper en silence.',
  'housekeeping.toArchive': 'À ranger',
  'housekeeping.toArchiveHint':
    'Sujets et actions réglés, et sans modification depuis {jours} jours. Archiver déplace la note sous `archive/` — Obsidian la voit toujours, Git la suit toujours.',
  'housekeeping.nothingToArchive':
    'Rien à ranger : tout ce qui est réglé est encore récent.',
  'housekeeping.keepAll': 'tout retenir',
  'housekeeping.archive': 'Archiver {n} note | Archiver {n} notes',
  'housekeeping.leftBehind':
    '{n} action vivante est rattachée à ce qui part. | {n} actions vivantes sont rattachées à ce qui part.',
  'housekeeping.orphans': 'Pièces jointes orphelines',
  'housekeeping.orphansHelp':
    'Plus aucune note ne les cite. Rien n’est supprimé tout seul : un fichier peut être cité hors du coffre, ou gardé exprès — et une pièce jointe supprimée par erreur ne se retrouve pas depuis la note qui ne la mentionne plus.',
  'housekeeping.noOrphan': 'Aucune pièce jointe orpheline.',
  'housekeeping.delete': 'Supprimer {n} fichier | Supprimer {n} fichiers',
  'housekeeping.deadLinks': 'Liens morts',
  'housekeeping.deadLinksHelp':
    'Les liens qui ne mènent à aucune note, regroupés par cible. Une note renommée hors de Cairn ou supprimée en laisse derrière elle ; les liens dans le code, vers une pièce jointe ou dans un modèle ne sont pas comptés.',
  'housekeeping.noDeadLink': 'Aucun lien mort.',
  'housekeeping.deadLinkCount':
    '{n} lien mort vers {cibles} cible | {n} liens morts vers {cibles} cibles',
  'housekeeping.citedBy': 'cité par {n} note | cité par {n} notes',
}

export default fr
