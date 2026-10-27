import type { Messages } from '../../../domain/i18n'

const en: Messages = {
  'semantic.label': 'Semantic search',
  'semantic.description':
    'Finds a note by meaning rather than by words, using vectors computed locally by Ollama.',
  'semantic.indexing': 'Vault vectors',
  'semantic.model': 'Ollama model',
  'semantic.modelMissing': 'Model « {modele} » missing. Install it: ollama pull {modele}',
  'semantic.state':
    '{aJour} note out of {total} indexed. | {aJour} notes out of {total} indexed.',
  'semantic.startIndexing': 'Index {n} note | Index {n} notes',
  'semantic.inProgress': '{faits} of {total}…',
  'semantic.stop': 'Stop',
  'semantic.mode': 'Meaning',
  'semantic.modeHint':
    'Searches by meaning. Requires the vault to be indexed, in the settings.',
}

export default en
