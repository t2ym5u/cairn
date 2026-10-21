/**
 * The feature register.
 *
 * Adding a feature means adding one line here and one `feature.ts` beside its
 * code. The host — `NoteView`, `Settings` — reads this list and never names a
 * feature itself.
 *
 * Features with no manifest yet (diagrams, hub blocks, quick capture) are
 * still wired by hand: they contribute inside the Markdown renderer or at the
 * window level, not as a note section, and forcing them into this shape would
 * be a worse fit than leaving them explicit.
 */
import { audio } from './audio/feature'
import { calendar } from './calendar/feature'
import { cells } from './cells/feature'
import { extraction } from './extraction/feature'
import { journal } from './journal/feature'
import { transcription } from './transcription/feature'
import type { Fonctionnalite } from './types'

/** Order matters: it is the order sections appear in a note. */
export const FONCTIONNALITES: Fonctionnalite[] = [
  audio,
  transcription,
  extraction,
  cells,
  calendar,
  journal,
]

export { activee, apportsNote } from './types'
export type { ApportNote, ContexteNote, Fonctionnalite } from './types'
