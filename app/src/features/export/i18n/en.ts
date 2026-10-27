/**
 * Messages for « export », in English. A missing key falls back on `fr.ts`.
 */
import type { Messages } from '../../../domain/i18n'

const en: Messages = {
  'export.label': 'Export',
  'export.description':
    'Turns a note or a set of notes into a PDF or a Word file, laid out for paper.',
  'export.title': 'Export',
  'export.count': '{n} note | {n} notes',
  'export.documentTitle': 'Document title',
  'export.groupBy': 'Group by type',
  'export.resolveBlocks': 'Replace query blocks by their result',
  'export.resolveBlocksHelp':
    'Otherwise the document carries the query, which nobody reads. Code cells always come out as code: paper executes nothing.',
  'export.pdf': 'PDF',
  'export.docx': 'Word (.docx)',
  'export.cancel': 'Cancel',
  'export.pdfHint':
    'The PDF goes through the system print dialog — « Save as PDF ». The .docx is written into the vault’s `_exports/`.',
  'export.export': 'Export…',
  'export.written': 'Written to {chemin}',
}

export default en
