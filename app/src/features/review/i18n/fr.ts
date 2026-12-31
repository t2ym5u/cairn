/**
 * Messages for « review », in French.
 *
 * They live here and not in the global catalogue: a feature carries its
 * strings the way it carries its domain and its adapters. Removing it takes
 * them with it; no core file keeps a trace.
 */
import type { Messages } from '../../api'

const fr: Messages = {
  'review.label': 'Revue',
  'review.description':
    'Le moment où la dispersion se regarde. Un tableau de bord montre ; une revue demande, et se termine.',
  'review.title': 'Revue',
  'review.intro':
    'Chaque chiffre du tableau de bord devient une question, et chaque question se règle ici. Quelques minutes, et c’est fini.',
  'review.progress': 'Étape {n} sur {total}',
  'review.leftToSettle': '{n} à régler | {n} à régler',
  'review.nothingToSettle': 'Rien à régler.',
  'review.nothingToSettleHint':
    'Pas de capture en attente, pas de note en vrac, pas d’action sans date, pas de sujet qui dort.',
  'review.finish': 'Terminer la revue',
  'review.next': 'Suivant',
  'review.previous': 'Précédent',
  'review.last': 'dernière revue le {date}',
  'review.etape.inbox': 'Captures à trier',
  'review.etape.orphans': 'Notes rattachées à rien',
  'review.etape.sansEcheance': 'Actions sans date',
  'review.etape.attente': 'En attente de quelqu’un',
  'review.etape.dormants': 'Sujets qui dorment',
  'review.etape.tropDeProjets': 'Trop de sujets ouverts',
  'review.etape.reunionsSansSuite': 'Réunions sans suite',
  'review.aide.reunionsSansSuite':
    'Ces deux dernières semaines, ces réunions n’ont produit ni action, ni décision. Tires-en une action, ou constate qu’il n’y avait rien à en tirer — et si c’est une réunion qui revient, demande-toi si un message ne suffirait pas.',
  'review.openMeeting': 'ouvrir pour en tirer une action',
  'review.nothingToDo': 'rien à en tirer',
  'review.aide.inbox':
    'Une capture est une idée attrapée au vol. Elle devient une action, ou une note rattachée à un sujet — mais elle ne reste pas là.',
  'review.aide.orphans':
    'Une note qui ne se rattache à rien est la mesure la plus directe du fourre-tout. Rattache-la, ou assume-la comme référence.',
  'review.aide.sansEcheance':
    'Une action sans date est une intention, pas un engagement. Donne-lui un jour, ou abandonne-la — les deux valent mieux que l’oubli.',
  'review.aide.attente':
    'Ce qui dépend de quelqu’un d’autre. Relancer, ou constater que c’est réglé.',
  'review.aide.dormants':
    'Actif sur le papier, sans activité en pratique. Mets en pause plutôt que de laisser mentir le statut.',
  'review.aide.tropDeProjets':
    'Au-delà de la limite que tu t’es donnée. Les moins récemment touchés sont proposés en premier.',
  'review.toAction': '→ action',
  'review.keepAsNote': 'garder en note',
  'review.attachTo': 'rattacher à…',
  'review.today': 'aujourd’hui',
  'review.thisWeek': 'dans 7 jours',
  'review.drop': 'abandonner',
  'review.takeBack': 'je reprends',
  'review.settled': 'c’est réglé',
  'review.pause': 'mettre en pause',
  'review.close': 'clore',
  'review.backOnIt': 'je m’y remets',
  'review.due': 'Revue à faire',
  'review.dueSince': 'Dernière revue il y a {n} jour | Dernière revue il y a {n} jours',
  'review.never': 'Aucune revue encore faite',
  'review.limit.title': 'Un sujet de trop',
  'review.limit.explanation':
    'Tu as déjà {actifs} sujets actifs, et tu t’es donné une limite de {limite}.',
  'review.limit.why':
    'Choisir maintenant lequel s’arrête coûte quelques secondes. Découvrir dans un an que douze sont à moitié faits coûte l’année.',
  'review.limit.allAreas':
    'La limite compte tous domaines confondus : certains de ces sujets ne sont pas dans celui que tu regardes.',
  'review.limit.whichToFree': 'Lequel mettre en pause ?',
  'review.limit.cancel': 'Finalement, non',
  'review.limit.setting': 'Sujets actifs au maximum',
  'review.limit.settingHint':
    'Au-delà, ouvrir un sujet exige d’en mettre un en pause. Le nombre se règle ; son existence, non.',
  'review.limit.cadence': 'Revue tous les',
  'review.limit.days': 'jours',
  'review.limit.anyway': 'Continuer quand même',
  'review.limit.anywayHint':
    'La limite est réglée en avertissement : elle prévient, elle ne refuse pas.',
  'review.limit.warnMode':
    'Réglée en avertissement — cette limite prévient sans refuser.',
  'review.limit.mode': 'Quand la limite est atteinte',
  'review.limit.modeBlock': 'Refuser',
  'review.limit.modeWarn': 'Avertir seulement',
  'review.limit.modeHint':
    'Refuser est le pari du produit : une limite qu’on peut ignorer sera ignorée. Avertir reste honnête tant que ce réglage se voit.',
  'review.limit.workingDays': 'jours ouvrés',
  'review.limit.unitHint':
    'En jours ouvrés, la revue ne tombe jamais un samedi ni un dimanche : une cadence qui n’est pas un multiple de sept se décale sinon dans la semaine.',
}

export default fr
