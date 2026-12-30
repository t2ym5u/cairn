/**
 * What the plugin takes from Cairn's shared domain (ADR-0018).
 *
 * The only file allowed to reach into `../../app/src`: every other module of
 * the plugin imports from here. During the transition both front ends read the
 * same domain, so a rule fixed once is fixed for both — and the day the Tauri
 * application is retired, this is the one file whose paths change.
 *
 * Pure modules only. Nothing here may pull in Vue, Tauri or the app's
 * adapters; `test/boundary.test.ts` holds the plugin to that.
 */

export {
  canOpenProject,
  actionFromNote,
  newEntity,
  type Refusal,
} from '../../app/src/domain/creation'
export { split, toEntity, toFile } from '../../app/src/domain/frontmatter'
export { linkTargets } from '../../app/src/domain/references'
export { insertOutput } from '../../app/src/domain/render'
export { type DemoFile, demoVault } from '../../app/src/domain/demo'
export { decisionLog, resume, type Signal } from '../../app/src/domain/agenda'
export { type GanttRow, gantt, windowFrom } from '../../app/src/domain/gantt'
export { board as kpiBoard, progressByProject } from '../../app/src/domain/kpi'
export { DisplayableError, messageOf } from '../../app/src/domain/errors'
export {
  translator,
  type Locale,
  type Messages,
  type Translator,
} from '../../app/src/domain/i18n'
export {
  type Action,
  type Decision,
  type Entity,
  type EntityType,
  isMeeting,
  isProject,
  type Meeting,
  type Project,
  TYPES,
} from '../../app/src/domain/types'
export type {
  AggregateCriterion,
  Criterion,
  Extraction,
  ExtractionEngine,
  Group,
  IndexPort,
  QueryField,
  QueryOutput,
  Segment,
} from '../../app/src/ports'
export { isAggregate } from '../../app/src/domain/criterion'
export { FIELD_TO_CODE, readField } from '../../app/src/domain/fields'
export { lacks } from '../../app/src/domain/bulk'
export { TEMPLATES_FOLDER } from '../../app/src/domain/templates'

export { default as coreFr } from '../../app/src/i18n/fr'
export { default as coreEn } from '../../app/src/i18n/en'

// Features: their pure domains, and the two adapters that are plain web APIs.
export { AudioCapture } from '../../app/src/features/audio/adapters/capture'
export { toMono16k } from '../../app/src/features/audio/adapters/conversion'
export { encodeWav } from '../../app/src/features/audio/domain/wav'
export {
  parseLine,
  toMarkdown as transcriptMarkdown,
} from '../../app/src/features/transcription/domain/whisper'
export {
  attribute,
  parseDiarization,
  type SpeakerTurn,
  toAttributedMarkdown,
} from '../../app/src/features/transcription/domain/diarization'
export {
  ExtractionSchema,
  INSTRUCTION,
  normalise as normaliseExtraction,
  toMarkdown as extractionMarkdown,
} from '../../app/src/features/extraction/domain/extraction'
export {
  type Draft,
  fromDrafts,
  propose,
} from '../../app/src/features/extraction/domain/entities'
export {
  COLUMN_ORDER,
  type HubBlock,
  parseBlock,
} from '../../app/src/features/hub/domain/hub'
export { colonnes, grid, timeline } from '../../app/src/features/hub/domain/views'
export { default as hubFr } from '../../app/src/features/hub/i18n/fr'
export { default as hubEn } from '../../app/src/features/hub/i18n/en'
export { claimsCell, parseCell } from '../../app/src/features/cells/domain/cell'
export { mergeVariables, preamble } from '../../app/src/features/cells/domain/preamble'
export { readEmitted } from '../../app/src/features/cells/domain/emitted'
export {
  review,
  reviewDue,
  daysSince,
  type Step as ReviewStep,
  toSettle,
} from '../../app/src/features/review/domain/review'
export {
  CAPTURE_FOLDER,
  captureNote,
} from '../../app/src/features/quick-capture/domain/capture'
export { default as captureFr } from '../../app/src/features/quick-capture/i18n/fr'
export { default as captureEn } from '../../app/src/features/quick-capture/i18n/en'
export { default as reviewFr } from '../../app/src/features/review/i18n/fr'
export { default as reviewEn } from '../../app/src/features/review/i18n/en'

// Journal, housekeeping, semantic search, export.
export {
  describeOperation,
  type Entry,
  type Operation as JournalOperation,
  parse as parseJournal,
  prune,
  serialise as serialiseEntry,
} from '../../app/src/features/journal/domain/journal'
export { isRefusal, repair } from '../../app/src/features/journal/domain/undo'
export {
  ARCHIVE_FOLDER,
  archivable,
  archivePath,
  leftBehind,
} from '../../app/src/features/housekeeping/domain/archive'
export { default as housekeepingFr } from '../../app/src/features/housekeeping/i18n/fr'
export { default as housekeepingEn } from '../../app/src/features/housekeeping/i18n/en'
export {
  nearest,
  textToIndex,
  toBytes,
  toReindex,
  toVector,
} from '../../app/src/features/semantic/domain/embedding'
export { batches, toEmbed } from '../../app/src/features/semantic/domain/indexing'
export { default as semanticFr } from '../../app/src/features/semantic/i18n/fr'
export { default as semanticEn } from '../../app/src/features/semantic/i18n/en'
export {
  build as buildExport,
  fileName as exportFileName,
} from '../../app/src/features/export/domain/document'
export { resolveBlocks } from '../../app/src/features/export/domain/resolve'
export { toPaper as hubToPaper } from '../../app/src/features/hub/domain/paper'
export { toDocx } from '../../app/src/features/export/adapters/docx'
export { default as exportFr } from '../../app/src/features/export/i18n/fr'
export { default as exportEn } from '../../app/src/features/export/i18n/en'
export { AUDIO_FOLDER } from '../../app/src/domain/attachments'
