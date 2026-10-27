/**
 * Messages de « diagrams », en français.
 *
 * Ils vivent ici et non dans le catalogue global : la fonctionnalité porte ses
 * chaînes comme elle porte son domaine et ses adaptateurs. La supprimer les
 * emporte ; aucun fichier du noyau n'en garde trace.
 */
import type { Messages } from '../../../domain/i18n'

const fr: Messages = {
  'diagrams.renduDuDiagramme': 'Rendu du diagramme…',
  'diagrams.label': 'Diagrammes',
  'diagrams.description':
    'Rend les blocs ```mermaid aux couleurs du thème. Les schémas plus riches s’ouvrent dans leur application native.',
}

export default fr
