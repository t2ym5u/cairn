import type { Messages } from '../../../domain/i18n'

const fr: Messages = {
  'semantic.label': 'Recherche sémantique',
  'semantic.description':
    'Retrouve une note par le sens plutôt que par les mots, grâce à des vecteurs calculés en local par Ollama.',
  'semantic.indexation': 'Vecteurs du coffre',
  'semantic.modele': 'Modèle Ollama',
  'semantic.modeleAbsent':
    'Modèle « {modele} » absent. Installe-le : ollama pull {modele}',
  'semantic.etat':
    '{aJour} note sur {total} indexée. | {aJour} notes sur {total} indexées.',
  'semantic.startIndexing': 'Indexer {n} note | Indexer {n} notes',
  'semantic.enCours': '{faits} sur {total}…',
  'semantic.stop': 'Arrêter',
  'semantic.mode': 'Sens',
  'semantic.modeAide':
    'Cherche par le sens. Exige que le coffre soit indexé, dans les réglages.',
}

export default fr
