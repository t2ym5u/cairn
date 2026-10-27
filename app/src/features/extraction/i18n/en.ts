/**
 * Messages for « extraction », in English. A missing key falls back on `fr.ts`.
 */
import type { Messages } from '../../../domain/i18n'

const en: Messages = {
  'extraction.actionsEtDecisions': 'Actions and decisions',
  'extraction.dejaCreee': '· already created',
  'extraction.ignorer': 'Dismiss',
  'extraction.relisAvantDeCreerLes':
    'Review before creating. Created entities enter the indicators and point back to this meeting.',
  'extraction.creerEntites': 'Create {n} entity | Create {n} entities',
  'extraction.aucunMoteurDisponible':
    'No engine available. Start Ollama (<code>ollama serve</code>), or add the API key to the Keychain: <code>security add-generic-password -s personal-hub -a anthropic -w &lt;key&gt;</code>',
  'extraction.action': 'action',
  'extraction.decision': 'decision',
  'extraction.label': 'Extraction',
  'extraction.description':
    'Pulls actions and decisions out of a transcript, through Ollama locally or the Claude API, and creates them after review.',
}

export default en
