/**
 * Messages for « extraction », in French.
 *
 * They live here and not in the global catalogue: a feature carries its
 * strings the way it carries its domain and its adapters. Removing it takes
 * them with it; no core file keeps a trace.
 */
import type { Messages } from '../../../domain/i18n'

const fr: Messages = {
  'extraction.actionsEtDecisions': 'Actions et décisions',
  'extraction.dejaCreee': '· déjà créée',
  'extraction.ignorer': 'Ignorer',
  'extraction.relisAvantDeCreerLes':
    'Relis avant de créer. Les entités créées entrent dans les indicateurs et pointent vers cette réunion.',
  'extraction.creerEntites': 'Créer {n} entité | Créer {n} entités',
  'extraction.aucunMoteurDisponible':
    'Aucun moteur disponible. Démarrer Ollama (<code>ollama serve</code>), ou ajouter la clé d’API au Trousseau : <code>security add-generic-password -s personal-hub -a anthropic -w &lt;clé&gt;</code>',
  'extraction.action': 'action',
  'extraction.decision': 'décision',
  'extraction.label': 'Extraction',
  'extraction.description':
    'Tire les actions et les décisions d’une transcription, par Ollama en local ou par l’API Claude, et les crée après relecture.',
}

export default fr
