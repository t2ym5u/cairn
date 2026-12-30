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
import type { FenceParser } from '../domain/render'
import type { Settings } from '../domain/settings'
import type { Entity } from '../domain/types'
import type { MainView } from '../domain/views'
import type { EmbedderPort, IndexPort, JournalPort, Platform, RunnerPort } from '../ports'

/**
 * What a contribution to a note can see.
 *
 * One object rather than a prop list: a feature picks what it needs, and
 * adding a field for one feature does not change the host's signature for the
 * others.
 */
export interface NoteContext {
  entity: Entity
  entities: Entity[]
  /** `apercu` | `edition` | `source`. Most contributions only show in preview. */
  mode: string
  settings: Settings
  platform: Platform
  /** The note's transcribed text, when it holds one. Empty otherwise. */
  transcription: string
  /** Handlers the host supplies, as `onEvent` props bound to the component. */
  events: Record<string, (...args: never[]) => void>
}

/** A section rendered above the note body. */
export interface NoteContribution {
  component: Component
  visible(c: NoteContext): boolean
  props(c: NoteContext): Record<string, unknown>
}

/**
 * What a fenced block's component can see, in the preview.
 *
 * Narrower than a note's context: a block is drawn inside the Markdown, and
 * the preview holds the index and the runner, not the whole platform.
 */
export interface FenceContext {
  /** What the feature's `parse` returned. */
  data: unknown
  /** The fence's body, as written. */
  source: string
  index: IndexPort
  runner: RunnerPort
  /**
   * Values handed to what runs in the note: the vault's, the note's own, and
   * those computed so far by the cells above (ADR-0003).
   */
  variables: {
    vault?: Record<string, unknown>
    note?: Record<string, unknown>
    run: Record<string, unknown>
  }
  /** Handlers the host supplies: `onChoose`, `onOutput`, `onVariables`. */
  events: Record<string, (...args: never[]) => void>
}

/**
 * A fenced block the feature draws itself — ` ```hub `, ` ```ts run `,
 * ` ```mermaid ` (ADR-0017).
 *
 * `claims`, `parse` and `toPaper` are pure and live in the feature's domain;
 * the core calls them without knowing whose they are. Switched off, the
 * feature claims nothing and its fences render as code.
 */
export interface FenceContribution extends Omit<FenceParser, 'id'> {
  component: Component
  props(c: FenceContext): Record<string, unknown>
  /**
   * The block as Markdown, for paper — the export calls it before rendering.
   * Throwing keeps the fence as written, so a broken block stays visible.
   */
  toPaper?(source: string, index: IndexPort): Promise<string>
}

/**
 * One choice in a `choice` field. `label` is a translation key; `text` is
 * shown as is — a language's own name, a product's.
 */
export type SettingOption = { value: string | number } & (
  | { label: string; text?: never }
  | { text: string; label?: never }
)

interface FieldBase {
  /** Shown only when this holds — a sub-setting of another one. */
  when?(r: Settings): boolean
}

interface KeyedField extends FieldBase {
  key: keyof Settings
  /** Translation key. */
  label: string
  /** Translation key for the line under the label. */
  hint?: string
  /** The hint is HTML from the catalogue — our text, never an entry. */
  hintHtml?: boolean
}

/**
 * A feature's own setting, declared rather than drawn (ADR-0017).
 *
 * The settings page renders these one after the other under the feature's
 * header; it names no feature. What does not fit a field — a list one adds
 * rows to — is a `custom` component, given the page's context and expected
 * to emit `update` with a partial settings object.
 */
export type SettingField =
  | (KeyedField & { kind: 'toggle' })
  | (KeyedField & {
      kind: 'number'
      min: number
      max: number
      /** Translation key written after the box: « days ». */
      suffix?: string
      /** A unit chosen beside the number, stored under its own key. */
      unit?: { key: keyof Settings; title: string; options: SettingOption[] }
    })
  | (KeyedField & {
      kind: 'text'
      /** Translation key. */
      placeholder?: string
      /** Label above and the box across the panel, for paths and URLs. */
      wide?: boolean
    })
  | (KeyedField & { kind: 'choice'; options: SettingOption[] })
  | (FieldBase & { kind: 'note'; text: string; html?: boolean })
  | (FieldBase & {
      kind: 'custom'
      component: Component
      props?(c: SettingsContext): Record<string, unknown>
    })

/** What a custom settings component may be handed. */
export interface SettingsContext {
  settings: Settings
  entities: Entity[]
  index: IndexPort
  embedder: EmbedderPort
  journal: JournalPort
  /** Handlers the page supplies: `onCancel` for the journal's undo. */
  events: Record<string, (...args: never[]) => void>
}

/**
 * What a command may do. Deliberately few verbs, all of them the host's: a
 * command asks for a view, a setting or a write, it does not reach into the
 * application.
 */
export interface CommandContext {
  platform: Platform
  settings: Settings
  /** The note open, if any. */
  note?: Entity
  openView(v: MainView): void
  updateSettings(patch: Partial<Settings>): void
  /** Writes a new body for a note, through the single write path. */
  rewrite(note: Entity, content: string): Promise<void>
  /** Undoes the last operation; the reason it refused, or `null`. */
  undo(): Promise<string | null>
  /** A line in the banner: a translation key and its parameters. */
  notify(key: string, params?: Record<string, string | number>): void
}

/** An entry in the palette's command mode (`>`), from a feature switched on. */
export interface Command {
  /** Unique: `<feature id>:<verb>` — a dot would read as a translation key. */
  id: string
  /** Translation key. */
  label: string
  /** Offered only when this holds — a command on the open note needs one. */
  when?(c: CommandContext): boolean
  run(c: CommandContext): void | Promise<void>
}

/** What a window-level contribution sees. */
export interface WindowContext {
  platform: Platform
  settings: Settings
  /** Whether the feature is switched on — `apply` undoes itself when not. */
  enabled: boolean
}

/**
 * Something held by the window rather than by a note: a global shortcut, a
 * second window. The host calls `apply` once the vault is open, then again
 * whenever the feature's toggle or one of `keys` changes.
 */
export interface WindowContribution {
  /** The settings `apply` reads, besides the toggle. */
  keys: (keyof Settings)[]
  apply(c: WindowContext): Promise<void>
}

export interface Feature {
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
  reglage?: keyof Settings
  /** Section contributed to a note view, if any. */
  note?: NoteContribution
  /** Fenced block rendered inside a note, if any. */
  fence?: FenceContribution
  /** Held by the window, outside any note, if any. */
  window?: WindowContribution
  /** The feature's own settings, under its header in the settings page. */
  settings?: SettingField[]
  /** Offered in the palette, after a `>`. */
  commands?: Command[]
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
export const enabled = (f: Feature, r: Settings): boolean =>
  f.reglage === undefined || r[f.reglage] !== false

/** The note sections to render, in registration order. */
export function noteContributions(
  features: Feature[],
  c: NoteContext,
): { id: string; component: Component; props: Record<string, unknown> }[] {
  return features
    .filter((f) => f.note && enabled(f, c.settings) && f.note.visible(c))
    .map((f) => ({
      id: f.id,
      component: f.note!.component,
      props: { ...f.note!.props(c), ...c.events },
    }))
}

/** The fence parsers of the features switched on, for `splitRender`. */
export const fenceParsers = (features: Feature[], r: Settings): FenceParser[] =>
  features
    .filter((f) => f.fence && enabled(f, r))
    .map((f) => ({ id: f.id, claims: f.fence!.claims, parse: f.fence!.parse }))

/** The fences that know how to put themselves on paper, among those switched on. */
export const paperFences = (
  features: Feature[],
  r: Settings,
): Pick<Required<FenceContribution>, 'claims' | 'toPaper'>[] =>
  features
    .filter((f) => f.fence?.toPaper && enabled(f, r))
    .map((f) => ({ claims: f.fence!.claims, toPaper: f.fence!.toPaper! }))
