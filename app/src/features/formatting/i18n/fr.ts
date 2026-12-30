/**
 * Messages for « formatting », in French.
 *
 * They live here and not in the global catalogue: a feature carries its
 * strings the way it carries its domain and its adapters. Removing it takes
 * them with it; no core file keeps a trace.
 */
import type { Messages } from '../../api'

const fr: Messages = {
  'formatting.label': 'Formatage des notes',
  'formatting.description':
    "Normalise le Markdown d'une note à l'enregistrement, et signale ce qu'elle seule peut corriger.",
  'formatting.formatOnSave': 'Formater à l’enregistrement',
  'formatting.formatOnSaveHint':
    'Les règles sont conservatrices, convergent — un second passage ne change rien — et ton coffre est sous Git. Rien n’est touché dans une clôture de code ni dans le frontmatter.',
  'formatting.puces': 'Unifier les puces sur `-`',
  'formatting.espacesFinaux': 'Retirer les espaces en fin de ligne',
  'formatting.lignesVides': 'Réduire les lignes vides consécutives',
  'formatting.titres': 'Aérer les titres',
  'formatting.finDeFichier': 'Un seul saut de ligne en fin de note',
  'formatting.lintNotes': 'Signaler les problèmes',
  'formatting.lintNotesHint':
    'Liens morts, titres en double, niveaux sautés, cases vides. Rien n’est corrigé : un lien mort peut vouloir dire « cette note reste à écrire ».',
  'formatting.problems': '{n} problème | {n} problèmes',
  'formatting.line': 'ligne {n}',
  'formatting.goTo': 'Aller à cet endroit dans la note',
  'formatting.hide': 'Masquer',
  'formatting.lint.deadLink': 'Lien vers une note qui n’existe pas : {target}',
  'formatting.lint.emptyLink': 'Lien sans cible',
  'formatting.lint.duplicateHeading': 'Titre déjà utilisé ligne {line} : « {titre} »',
  'formatting.lint.skippedLevel': 'Niveau de titre sauté, de {de} à {a}',
  'formatting.lint.emptyTask': 'Case à cocher sans texte',
  'formatting.command.formatNote': 'Formater la note ouverte',
}

export default fr
