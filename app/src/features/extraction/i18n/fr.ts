/**
 * Messages for « extraction », in French.
 *
 * They live here and not in the global catalogue: a feature carries its
 * strings the way it carries its domain and its adapters. Removing it takes
 * them with it; no core file keeps a trace.
 */
import type { Messages } from '../../../domain/i18n'

const fr: Messages = {
  'extraction.actionsAndDecisions': 'Actions et décisions',
  'extraction.alreadyCreated': '· déjà créée',
  'extraction.dismiss': 'Ignorer',
  'extraction.extract': 'Extraire',
  'extraction.extracting': 'Extraction…',
  'extraction.reviewHint':
    'Relis avant de créer. Les entités créées entrent dans les indicateurs et pointent vers cette réunion.',
  'extraction.createEntities': 'Créer {n} entité | Créer {n} entités',
  'extraction.noEngine':
    'Aucun moteur disponible. Démarrer Ollama (<code>ollama serve</code>), ou ajouter la clé d’API au Trousseau : <code>security add-generic-password -s personal-hub -a anthropic -w &lt;clé&gt;</code>',
  'extraction.action': 'action',
  'extraction.decision': 'décision',
  'extraction.label': 'Extraction',
  'extraction.description':
    'Tire les actions et les décisions d’une transcription, par Ollama en local ou par l’API Claude, et les crée après relecture.',
}

export default fr
