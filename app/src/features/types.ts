/**
 * What a feature declares about itself.
 *
 * Step 1 of the isolation put each feature's code in one folder; this is step
 * 2, which removes the host's knowledge of them. `NoteView` used to name
 * `<Transcription>` and `<Extraction>` in its template and carry a port prop
 * for each: adding a tenth feature meant editing the host again.
 *
 * A feature now declares what it contributes and under which conditions, and
 * the host renders the register. The host knows the *shape* of a contribution,
 * never the list.
 */
import type { Component } from 'vue'
import type { Messages } from '../domain/i18n'
import type { Reglages } from '../domain/settings'
import type { Entity } from '../domain/types'
import type { Platform } from '../ports'

/**
 * What a contribution to a note can see.
 *
 * One object rather than a prop list: a feature picks what it needs, and
 * adding a field for one feature does not change the host's signature for the
 * others.
 */
export interface ContexteNote {
  entity: Entity
  entities: Entity[]
  /** `apercu` | `edition` | `source`. Most contributions only show in preview. */
  mode: string
  settings: Reglages
  platform: Platform
  /** The note's transcribed text, when it holds one. Empty otherwise. */
  transcription: string
  /** Handlers the host supplies, as `onEvent` props bound to the component. */
  evenements: Record<string, (...args: never[]) => void>
}

/** A section rendered above the note body. */
export interface ApportNote {
  composant: Component
  visible(c: ContexteNote): boolean
  props(c: ContexteNote): Record<string, unknown>
}

export interface Fonctionnalite {
  /** Stable identifier; also the folder name under `features/`. */
  id: string
  /** Translation key for the name shown in the settings panel. */
  label: string
  /** Translation key for the one-sentence description. */
  description: string
  /**
   * The settings key that switches it off. A feature with no key is always on
   * — the vault's structure does not get a toggle.
   */
  reglage?: keyof Reglages
  /** Section contributed to a note view, if any. */
  note?: ApportNote
  /**
   * The feature's own messages, one catalogue per language.
   *
   * They live with the feature, never in the global catalogue: removing a
   * feature must take its strings with it, and a third-party plugin has to be
   * able to ship its own without touching the core. `architecture.test.ts`
   * checks every key is namespaced under the feature's id.
   */
  messages?: Record<string, Messages>
  /**
   * Tauri permissions this feature needs.
   *
   * Declarative so one can answer « what does disabling this buy me? » without
   * reading the adapter. `permissions.test.ts` checks every one of them is
   * actually granted — a feature that silently needs more than it declares is
   * exactly what a permission list is meant to prevent.
   */
  permissions?: string[]
}

/** Whether a feature is switched on in the given settings. */
export const activee = (f: Fonctionnalite, r: Reglages): boolean =>
  f.reglage === undefined || r[f.reglage] !== false

/** The note sections to render, in registration order. */
export function apportsNote(
  features: Fonctionnalite[],
  c: ContexteNote,
): { id: string; composant: Component; props: Record<string, unknown> }[] {
  return features
    .filter((f) => f.note && activee(f, c.settings) && f.note.visible(c))
    .map((f) => ({
      id: f.id,
      composant: f.note!.composant,
      props: { ...f.note!.props(c), ...c.evenements },
    }))
}
