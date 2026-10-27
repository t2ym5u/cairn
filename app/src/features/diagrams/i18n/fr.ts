/**
 * Messages for « diagrams », in French.
 *
 * They live here and not in the global catalogue: a feature carries its
 * strings the way it carries its domain and its adapters. Removing it takes
 * them with it; no core file keeps a trace.
 */
import type { Messages } from '../../../domain/i18n'

const fr: Messages = {
  'diagrams.renduDuDiagramme': 'Rendu du diagramme…',
  'diagrams.label': 'Diagrammes',
  'diagrams.description':
    'Rend les blocs ```mermaid aux couleurs du thème. Les schémas plus riches s’ouvrent dans leur application native.',
}

export default fr
