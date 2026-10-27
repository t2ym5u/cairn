import type { Messages } from '../../../domain/i18n'

const fr: Messages = {
  'semantic.label': 'Recherche sémantique',
  'semantic.description':
    'Retrouve une note par le sens plutôt que par les mots, grâce à des vecteurs calculés en local par Ollama.',
  'semantic.indexing': 'Vecteurs du coffre',
  'semantic.model': 'Modèle Ollama',
  'semantic.modelMissing':
    'Modèle « {modele} » absent. Installe-le : ollama pull {modele}',
  'semantic.state':
    '{aJour} note sur {total} indexée. | {aJour} notes sur {total} indexées.',
  'semantic.startIndexing': 'Indexer {n} note | Indexer {n} notes',
  'semantic.inProgress': '{faits} sur {total}…',
  'semantic.stop': 'Arrêter',
  'semantic.mode': 'Sens',
  'semantic.modeHint':
    'Cherche par le sens. Exige que le coffre soit indexé, dans les réglages.',
}

export default fr
