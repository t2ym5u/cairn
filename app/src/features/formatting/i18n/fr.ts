/**
 * Messages for « formatting », in French.
 *
 * They live here and not in the global catalogue: a feature carries its
 * strings the way it carries its domain and its adapters. Removing it takes
 * them with it; no core file keeps a trace.
 */
import type { Messages } from '../../../domain/i18n'

const fr: Messages = {
  'formatting.label': 'Formatage des notes',
  'formatting.description':
    "Normalise le Markdown d'une note à l'enregistrement, et signale ce qu'elle seule peut corriger.",
  'formatting.formatageAuto': 'Formater à l’enregistrement',
  'formatting.formatageAutoAide':
    'Les règles sont conservatrices, convergent — un second passage ne change rien — et ton coffre est sous Git. Rien n’est touché dans une clôture de code ni dans le frontmatter.',
  'formatting.puces': 'Unifier les puces sur `-`',
  'formatting.espacesFinaux': 'Retirer les espaces en fin de ligne',
  'formatting.lignesVides': 'Réduire les lignes vides consécutives',
  'formatting.titres': 'Aérer les titres',
  'formatting.finDeFichier': 'Un seul saut de ligne en fin de note',
  'formatting.lintNotes': 'Signaler les problèmes',
  'formatting.lintNotesAide':
    'Liens morts, titres en double, niveaux sautés, cases vides. Rien n’est corrigé : un lien mort peut vouloir dire « cette note reste à écrire ».',
  'formatting.problemes': '{n} problème | {n} problèmes',
  'formatting.ligne': 'ligne {n}',
  'formatting.masquer': 'Masquer',
  'formatting.lint.lienMort': 'Lien vers une note qui n’existe pas : {cible}',
  'formatting.lint.lienVide': 'Lien sans cible',
  'formatting.lint.titreEnDouble': 'Titre déjà utilisé ligne {ligne} : « {titre} »',
  'formatting.lint.niveauSaute': 'Niveau de titre sauté, de {de} à {a}',
  'formatting.lint.tacheVide': 'Case à cocher sans texte',
}

export default fr
