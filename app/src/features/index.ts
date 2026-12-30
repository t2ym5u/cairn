/**
 * The feature register.
 *
 * Adding a feature means adding one line here and one `feature.ts` beside its
 * code. The host — `NoteView`, `Settings` — reads this list and never names a
 * feature itself.
 *
 * Every feature is listed, including the three that contribute nothing to a
 * note — diagrams and hub blocks render a fenced Markdown block, quick capture
 * owns a window and a global shortcut. They are here for what they *do*
 * declare: a label, a toggle, their permissions and their own messages.
 */
import { audio } from './audio/feature'
import { banner } from './banner/feature'
import { calendar } from './calendar/feature'
import { cells } from './cells/feature'
import { diagrams } from './diagrams/feature'
import { exporter } from './export/feature'
import { extraction } from './extraction/feature'
import { formatting } from './formatting/feature'
import { housekeeping } from './housekeeping/feature'
import { hub } from './hub/feature'
import { journal } from './journal/feature'
import { review } from './review/feature'
import { semantic } from './semantic/feature'
import { quickCapture } from './quick-capture/feature'
import { recurrence } from './recurrence/feature'
import { transcription } from './transcription/feature'
import type { Feature } from './types'

/** Order matters: it is the order sections appear in a note. */
export const FEATURES: Feature[] = [
  banner,
  audio,
  transcription,
  extraction,
  exporter,
  cells,
  calendar,
  journal,
  diagrams,
  formatting,
  housekeeping,
  hub,
  quickCapture,
  recurrence,
  review,
  semantic,
]

export { enabled, noteContributions, fenceParsers, paperFences } from './types'
export type {
  NoteContribution,
  NoteContext,
  Feature,
  FenceContext,
  FenceContribution,
  WindowContribution,
  SettingField,
  SettingOption,
  SettingsContext,
  Command,
  CommandContext,
} from './types'
