import type { Messages } from '../../../domain/i18n'

const en: Messages = {
  'semantic.label': 'Semantic search',
  'semantic.description':
    'Finds a note by meaning rather than by words, using vectors computed locally by Ollama.',
  'semantic.indexation': 'Vault vectors',
  'semantic.modele': 'Ollama model',
  'semantic.modeleAbsent': 'Model « {modele} » missing. Install it: ollama pull {modele}',
  'semantic.etat':
    '{aJour} note out of {total} indexed. | {aJour} notes out of {total} indexed.',
  'semantic.startIndexing': 'Index {n} note | Index {n} notes',
  'semantic.enCours': '{faits} of {total}…',
  'semantic.stop': 'Stop',
  'semantic.mode': 'Meaning',
  'semantic.modeAide':
    'Searches by meaning. Requires the vault to be indexed, in the settings.',
}

export default en
