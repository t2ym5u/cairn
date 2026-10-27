/**
 * Messages for « export », in French.
 *
 * They live here and not in the global catalogue: a feature carries its
 * strings the way it carries its domain and its adapters. Removing it takes
 * them with it; no core file keeps a trace.
 */
import type { Messages } from '../../../domain/i18n'

const fr: Messages = {
  'export.label': 'Export',
  'export.description':
    'Sort une note ou un ensemble de notes en PDF ou en Word, avec une mise en page faite pour le papier.',
  'export.title': 'Exporter',
  'export.count': '{n} note | {n} notes',
  'export.documentTitle': 'Titre du document',
  'export.groupBy': 'Grouper par type',
  'export.resolveBlocks': 'Remplacer les blocs de requête par leur résultat',
  'export.resolveBlocksHelp':
    'Sinon le document porte la requête, ce qui ne se lit pas. Les cellules de code, elles, sortent toujours en code : le papier n’exécute rien.',
  'export.pdf': 'PDF',
  'export.docx': 'Word (.docx)',
  'export.cancel': 'Annuler',
  'export.pdfHint':
    'Le PDF passe par le dialogue d’impression du système — « Enregistrer au format PDF ». Le .docx est écrit dans `_exports/` du coffre.',
  'export.export': 'Exporter…',
  'export.written': 'Écrit dans {chemin}',
}

export default fr
