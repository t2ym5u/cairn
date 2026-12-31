/**
 * The core, as a feature may see it (ADR-0017).
 *
 * A feature under `features/<id>/` imports from its own folder, from packages,
 * and from **here** — nothing else of the core, and no other feature.
 * `architecture.test.ts` holds every file to that. What is listed below is
 * therefore the whole contract between Cairn and its features: a change here
 * is a change to every feature, and the day features come from elsewhere,
 * this file is the API to version.
 *
 * Pure: types and functions, no Vue. A feature's `domain/` may import it. The
 * interface side — composables, shared components — is `ui-api.ts`, which a
 * `domain/` folder may not reach.
 *
 * Named exports only, never `export *`: the surface is read here, not
 * inferred, and growing it is a decision one sees in a diff.
 */

// The manifest: what a feature declares about itself.
export type {
  Command,
  CommandContext,
  Feature,
  FenceContext,
  FenceContribution,
  NoteContext,
  NoteContribution,
  SettingField,
  SettingOption,
  SettingsContext,
  WindowContext,
  WindowContribution,
} from './types'

// The six entities.
export {
  type Action,
  type Entity,
  isAction,
  isDecision,
  isMeeting,
  isProject,
  type Meeting,
  type Project,
} from '../domain/types'

// The ports, and the criterion the index reads.
export type {
  AggregateCriterion,
  AudioPort,
  CalendarPort,
  CapturePort,
  CaptureState,
  Criterion,
  Device,
  DiarizerPort,
  EmbedderPort,
  Extraction,
  ExtractionEngine,
  ExtractorPort,
  Group,
  IndexPort,
  JournalPort,
  Platform,
  QueryField,
  QueryOutput,
  RunnerPort,
  Segment,
  ShellPort,
  TranscriberPort,
  VaultPort,
} from '../ports'

// Reading a criterion someone typed.
export {
  BlockError,
  isAggregate,
  parseCriterion,
  queryField,
  textList,
} from '../domain/criterion'

// Messages and dates in the reader's language.
export {
  bcp47Tag,
  formatDate,
  type Locale,
  type Messages,
} from '../domain/i18n'

// An error that carries a translation key.
export {
  DisplayableError,
  messageOf,
} from '../domain/errors'

// The settings, read and typed.
export {
  type Calendar,
  LANGUAGES,
  type LimitMode,
  load,
  type Settings,
} from '../domain/settings'

// Reading a field by its query name.
export {
  FIELD_TO_CODE,
  readField,
} from '../domain/fields'

// The Markdown of a note.
export { extractLinks } from '../domain/frontmatter'

// A note template, under `_modeles/`: a mould, not a note.
export { isTemplate } from '../domain/bulk'

// Creating a note.
export {
  newEntity,
  type Refusal,
} from '../domain/creation'

// Calendar arithmetic — never in milliseconds.
export {
  isoDay,
  shiftBy,
} from '../domain/agenda'

// Where attachments live in the vault.
export { AUDIO_FOLDER } from '../domain/attachments'

// A gesture over many notes, as the journal records it.
export type {
  BulkField,
  Change,
} from '../domain/bulk'

// Markdown to HTML, for paper.
export { render } from '../domain/render'
