/**
 * Messages for « review », in French.
 *
 * They live here and not in the global catalogue: a feature carries its
 * strings the way it carries its domain and its adapters. Removing it takes
 * them with it; no core file keeps a trace.
 */
import type { Messages } from '../../../domain/i18n'

const fr: Messages = {
  'review.label': 'Revue',
  'review.description':
    'Le moment où la dispersion se regarde. Un tableau de bord montre ; une revue demande, et se termine.',
  'review.titre': 'Revue',
  'review.intro':
    'Chaque chiffre du tableau de bord devient une question, et chaque question se règle ici. Quelques minutes, et c’est fini.',
  'review.avancement': 'Étape {n} sur {total}',
  'review.resteARegler': '{n} à régler | {n} à régler',
  'review.rienARegler': 'Rien à régler.',
  'review.rienARglerAide':
    'Pas de capture en attente, pas de note en vrac, pas d’action sans date, pas de projet qui dort.',
  'review.terminer': 'Terminer la revue',
  'review.next': 'Suivant',
  'review.precedente': 'Précédent',
  'review.last': 'dernière revue le {date}',
  'review.etape.inbox': 'Captures à trier',
  'review.etape.orphans': 'Notes rattachées à rien',
  'review.etape.sansEcheance': 'Actions sans date',
  'review.etape.attente': 'En attente de quelqu’un',
  'review.etape.dormants': 'Projets qui dorment',
  'review.etape.tropDeProjets': 'Trop de projets ouverts',
  'review.aide.inbox':
    'Une capture est une idée attrapée au vol. Elle devient une action, ou une note rattachée à un projet — mais elle ne reste pas là.',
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
  'review.enAction': '→ action',
  'review.garderEnNote': 'garder en note',
  'review.rattacherA': 'rattacher à…',
  'review.aujourdhui': 'aujourd’hui',
  'review.cetteSemaine': 'dans 7 jours',
  'review.abandonner': 'abandonner',
  'review.resume': 'je reprends',
  'review.regle': 'c’est réglé',
  'review.mettreEnPause': 'mettre en pause',
  'review.clore': 'clore',
  'review.jeMyRemets': 'je m’y remets',
  'review.due': 'Revue à faire',
  'review.dueDepuis': 'Dernière revue il y a {n} jour | Dernière revue il y a {n} jours',
  'review.jamais': 'Aucune revue encore faite',
  'review.limite.titre': 'Un projet de trop',
  'review.limite.explication':
    'Tu as déjà {actifs} projets actifs, et tu t’es donné une limite de {limite}.',
  'review.limite.pourquoi':
    'Choisir maintenant lequel s’arrête coûte quelques secondes. Découvrir dans un an que douze sont à moitié faits coûte l’année.',
  'review.limite.tousDomaines':
    'La limite compte tous domaines confondus : certains de ces projets ne sont pas dans celui que tu regardes.',
  'review.limite.quelLiberer': 'Lequel mettre en pause ?',
  'review.limite.renoncer': 'Finalement, non',
  'review.limite.reglage': 'Projets actifs au maximum',
  'review.limite.reglageAide':
    'Au-delà, ouvrir un projet exige d’en mettre un en pause. Le nombre se règle ; son existence, non.',
  'review.limite.cadence': 'Revue tous les',
  'review.limite.jours': 'jours',
}

export default fr
