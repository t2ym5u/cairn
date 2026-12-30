/**
 * Application settings.
 *
 * Everything is local and single-user, so `localStorage` is enough. Loading
 * tolerates a partial or corrupted configuration — an unreadable setting falls
 * back to its default rather than keeping the application from starting.
 */

import {
  EDITORS as EDITEURS_INTERNE,
  type CodeEditor as EditeurCodeInterne,
} from './external-editor'
import { CHOICES, CUSTOM, stackOf, type FontRole } from './fonts'
import { calloutCss, resolveCallouts, TYPE_VALIDE, type Callout } from './callouts'
import { DEFAULT_RULES, type FormatRules } from '../features/formatting/domain/format'
import { UI_LANGUAGES, type UiLanguage } from './i18n'
import { CADENCE_UNITS, type CadenceUnit } from '../features/review/domain/review'
import { VIEW_KEYS } from './views'

export { CHOICES as POLICES, CUSTOM, type FontRole } from './fonts'

export const THEMES = ['system', 'clair', 'sombre', 'custom'] as const

/** What the project limit does when it is reached. */
export const LIMIT_MODES = ['block', 'warn'] as const
export type LimitMode = (typeof LIMIT_MODES)[number]
export type Theme = (typeof THEMES)[number]

/**
 * Tokens exposed for customisation. Deliberately narrow: most of the 25
 * semantic tokens cover roles that follow from the others, and handing them
 * all over would mostly produce unreadable themes.
 */
export const TOKENS = [
  'fond',
  'surface',
  'survol',
  'texte',
  'doux',
  'bordure',
  'lien',
] as const
export type Token = (typeof TOKENS)[number]

export const TOKEN_LABEL: Record<Token, string> = {
  fond: 'token.fond',
  surface: 'token.surface',
  survol: 'token.survol',
  texte: 'token.texte',
  doux: 'token.doux',
  bordure: 'token.bordure',
  lien: 'token.lien',
}

export const NOTE_MODES = ['apercu', 'edition', 'source'] as const
export type NoteMode = (typeof NOTE_MODES)[number]

/**
 * The mode a note opens in.
 *
 * A note one has just created opens **where one can type**: it is empty, or
 * filled by a template one is about to edit, and the preview of either shows
 * nothing one came for. The first gesture was always the same — change mode.
 *
 * It does not force `edition` though. Someone whose default is `source`
 * works in Markdown by hand, and sending them to the block editor would be
 * the same disservice in the other direction. The rule is narrower than it
 * looks: **a created note never opens in the preview.**
 */
export const openingMode = (defaut: NoteMode, justCreated: boolean): NoteMode =>
  justCreated && defaut === 'apercu' ? 'edition' : defaut

export const LANGUAGES = ['fr', 'en', 'de', 'es'] as const
export type Language = (typeof LANGUAGES)[number]

export const ENGINES = ['ollama', 'claude'] as const
export type Engine = (typeof ENGINES)[number]

export { EDITORS, EDITOR_LABEL, type CodeEditor } from './external-editor'

export interface Vault {
  /** Local identifier: doubles as the index file name. */
  id: string
  name: string
  path: string
}

export interface Calendar {
  /** Local identifier, unrelated to anything the remote calendar knows. */
  id: string
  name: string
  /**
   * Secret iCal URL. A credential in itself: whoever holds it reads the
   * calendar. It lives in the settings (application data), never in the vault,
   * which is tracked in Git.
   */
  url: string
  active: boolean
}

export interface Settings {
  // Apparence
  theme: Theme
  /** Starting palette for the custom theme; tokens left alone come from it. */
  baseCustom: 'clair' | 'sombre'
  /** Custom-theme overrides, as hex colours. */
  palette: Partial<Record<Token, string>>
  /** Accent colour: links, bars, selection. */
  accent: string
  /** Text size in pixels, applied at the document root. */
  tailleTexte: number
  /** Maximum width of a note body, in pixels. `0` means full width. */
  largeurTexte: number
  /** Width of the side panel, in pixels. */
  largeurSidebar: number

  /** Font per role: a catalogue key, or `perso` for a hand-typed one. */
  polices: Record<FontRole, string>
  /** Hand-typed family names, used when the key is `perso`. */
  policesPerso: Record<FontRole, string>

  // Interface state, persisted so it survives a restart
  sidebarPliee: boolean
  /** Whether the note's right-hand panel — outline, backlinks, related notes — is folded. */
  panneauDroitPlie: boolean
  /** Whether the list of views at the top of the sidebar is folded away. */
  sidebarViewsFolded: boolean
  /**
   * Views hidden from that list.
   *
   * Hidden, not removed: the view still exists and the one that is open stays
   * open. Seven entries is a lot for someone who uses three.
   */
  sidebarViewsHidden: string[]

  // Features
  audio: boolean
  transcription: boolean
  extraction: boolean
  cells: boolean
  /** Editing shortcuts modelled on Visual Studio Code. */
  vscodeShortcuts: boolean
  /** Capture rapide par raccourci global. */
  captureRapide: boolean
  /** Global shortcut combination, in Tauri's notation. */
  raccourciCapture: string
  /** Editor opened by a project's « Ouvrir le dépôt » button. */
  editeurCode: EditeurCodeInterne

  /** iCal calendars merged into the agenda. */
  calendriers: Calendar[]
  /** Minutes between two automatic calendar fetches. Zero disables them. */
  calendrierMinutes: number

  /** Known vaults. A vault means a real boundary, not a tidying preference. */
  vaults: Vault[]
  /** Identifier of the open vault. */
  coffreActif: string
  /** One line per note saying what it waits on and what it lacks. */
  bandeauNote: boolean
  blocsHub: boolean
  /** Whether ```mermaid fences are rendered. */
  diagrammes: boolean
  rechercheSemantique: boolean
  /**
   * Ollama model producing the vectors.
   *
   * `nomic-embed-text` by default: multilingual, small, and the one Ollama
   * documents for this job. Changing it invalidates every stored vector —
   * two models do not share a space.
   */
  modeleEmbedding: string

  // Preferences
  /** Interface language. The vault's own vocabulary never follows it. */
  langueUI: UiLanguage
  /**
   * Normalise a note's Markdown when it is saved.
   *
   * Writing into the user's files on every save is only acceptable because
   * the rules are conservative, converge — a second pass changes nothing —
   * and the vault is under Git (ADR-0001).
   */
  formatageAuto: boolean
  /** Which normalisation rules run. */
  formatRules: FormatRules
  /** Report problems a note cannot fix on its own: dead links, duplicates. */
  lintNotes: boolean
  /**
   * Callout types added or redefined by the user.
   *
   * The marker stays in the note whatever the style: a type whose definition
   * is removed falls back to the plain quote it already was.
   */
  callouts: Callout[]
  modeNoteDefaut: NoteMode
  langueTranscription: Language
  moteurExtraction: Engine
  modeleWhisper: string
  /** Speaker diarisation. Off by default: it needs two models to be fetched. */
  diarisation: boolean
  /** Path to the pyannote segmentation ONNX model. */
  modeleSegmentation: string
  /** Path to the speaker-embedding ONNX model. */
  modeleEmpreinte: string
  ollamaModel: string
  /** Days of inactivity after which a project counts as dormant. */
  dormantThreshold: number
  /** Days after which a settled note is proposed for archiving. */
  seuilArchive: number

  /**
   * How many projects may be active at once.
   *
   * **A refusal, not a warning** (ADR-0014). The number is adjustable because
   * a limit nobody chose is a limit everybody works around; what is not
   * adjustable is that there is one.
   */
  projectLimit: number
  /**
   * What the limit does when it is reached.
   *
   * `block` is the decision ADR-0014 took, and the default. `warn` shows the
   * same refusal, with the same list of projects to free, but leaves a way
   * past it.
   *
   * It exists because the alternative was worse. Someone who finds the limit
   * in the way raises it — to fifty, to a hundred — and the rule dies
   * silently, with nothing to say it has. A named mode dies out loud: it is
   * one line in the settings, and anyone can see which one is on.
   */
  projectLimitMode: LimitMode
  /** Days between two reviews. */
  cadenceRevue: number
  /**
   * How that cadence counts its days.
   *
   * `working` skips Saturdays and Sundays, which is what pins a cadence that
   * is not a multiple of seven to the week: three calendar days from a Monday
   * review falls on Thursday, then Sunday, then Wednesday — and a reminder
   * waiting on a Sunday is one met on Monday already a day late.
   */
  cadenceRevueUnite: CadenceUnit
  /** Days after which an untriaged capture becomes an alert. */
  seuilInbox: number
  /** ISO day of the last review. Empty while there has never been one. */
  derniereRevue: string
  /**
   * The version the « What's new » window was last closed on. Empty until
   * it has been: the window then opens once, on whatever is running.
   */
  lastSeenVersion: string
  /**
   * Values handed to every code cell of the vault, as `vars`.
   *
   * In the settings rather than in a note, so they stay out of Git — but
   * stored in clear all the same. A real secret belongs in the Keychain.
   */
  variables: Record<string, string>
}

/**
 * What the side panel may be dragged to.
 *
 * Exported because two places need the same figures: `normalise()`, which
 * guards what is read back from disk, and the drag handle, which must clamp
 * live — a panel one can drag to zero is a panel one cannot get back.
 */
export const SIDEBAR_WIDTH = { min: 180, max: 560 } as const

export const DEFAULTS: Settings = {
  theme: 'system',
  baseCustom: 'clair',
  palette: {},
  accent: '#2a78d6',
  tailleTexte: 16,
  largeurTexte: 720,
  largeurSidebar: 288,
  polices: { interface: 'system', notes: 'system', code: 'system' },
  policesPerso: { interface: '', notes: '', code: '' },

  sidebarPliee: false,
  panneauDroitPlie: false,
  sidebarViewsFolded: false,
  sidebarViewsHidden: [],

  audio: true,
  transcription: true,
  extraction: true,
  cells: true,
  vscodeShortcuts: true,
  captureRapide: true,
  raccourciCapture: 'CommandOrControl+Shift+Space',
  editeurCode: 'vscode',
  calendriers: [],
  calendrierMinutes: 15,
  vaults: [],
  coffreActif: '',
  bandeauNote: true,
  blocsHub: true,
  diagrammes: true,
  rechercheSemantique: false,
  modeleEmbedding: 'nomic-embed-text',

  langueUI: 'system',
  formatageAuto: true,
  formatRules: { ...DEFAULT_RULES },
  lintNotes: true,
  callouts: [],
  modeNoteDefaut: 'apercu',
  langueTranscription: 'fr',
  moteurExtraction: 'ollama',
  modeleWhisper: '',
  diarisation: false,
  modeleSegmentation: '',
  modeleEmpreinte: '',
  ollamaModel: 'llama3.1',
  dormantThreshold: 30,
  seuilArchive: 180,
  projectLimit: 5,
  projectLimitMode: 'block',
  cadenceRevue: 7,
  cadenceRevueUnite: 'calendar',
  seuilInbox: 3,
  derniereRevue: '',
  lastSeenVersion: '',
  variables: {},
}

const CLE = 'personal-hub.reglages'
const HEXA = /^#[0-9a-f]{6}$/i

const oneOf = <T>(values: readonly T[], v: unknown, defaut: T): T =>
  values.includes(v as T) ? (v as T) : defaut

const integer = (v: unknown, defaut: number, min: number, max: number): number => {
  const n = Number(v)
  return Number.isFinite(n) && n >= min && n <= max ? Math.round(n) : defaut
}

const boolean = (v: unknown, defaut: boolean): boolean =>
  typeof v === 'boolean' ? v : defaut

/**
 * Reads the old spelling of « system ».
 *
 * The English pass turned the stored value `systeme` into `systemDark`, which
 * says « dark » about a theme, a font, a language and an editor alike — three
 * of those four being nonsense. The value is now `system`.
 *
 * **Only the editor needs this.** Every other field validated through
 * `oneOf` falls back on its default when the stored value is unknown, and for
 * `theme`, `polices` and `langueUI` that default *is* `system`: the old
 * spelling lands on the new one with the same meaning, by itself. The
 * editor's default is `vscode`, so without this line someone who had chosen
 * « the system's default editor » would silently find themselves on VS Code.
 *
 * It may go at the next version: a migration that protects one setting does
 * not need to outlive it.
 */
const wasSystem = (v: unknown): unknown => (v === 'systemDark' ? 'system' : v)

/**
 * Hidden views, kept to the ones that exist.
 *
 * A view dropped from the application must not stay hidden in a stored
 * setting: it would be a name nothing answers to, and the day it comes back
 * it would come back invisible.
 */
const hiddenViews = (v: unknown): string[] =>
  Array.isArray(v) ? [...new Set(v.filter((x) => VIEW_KEYS.includes(x as string)))] : []

/** Validates any object into complete settings, field by field. */
export function normalise(raw: unknown): Settings {
  const o = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<
    string,
    unknown
  >
  const palette: Partial<Record<Token, string>> = {}
  const rawPalette = (
    typeof o.palette === 'object' && o.palette !== null ? o.palette : {}
  ) as Record<string, unknown>
  for (const j of TOKENS) {
    const v = rawPalette[j]
    // An unreadable token is simply dropped: it falls back to the base palette.
    if (typeof v === 'string' && HEXA.test(v)) palette[j] = v
  }

  return {
    theme: oneOf(THEMES, o.theme, DEFAULTS.theme),
    baseCustom: oneOf(['clair', 'sombre'] as const, o.baseCustom, DEFAULTS.baseCustom),
    palette,
    accent:
      typeof o.accent === 'string' && HEXA.test(o.accent) ? o.accent : DEFAULTS.accent,
    tailleTexte: integer(o.tailleTexte, DEFAULTS.tailleTexte, 11, 24),
    // `0` is the sentinel for full width, deliberately outside the usual range.
    polices: roles(
      o.polices,
      (role, v) =>
        v === CUSTOM || CHOICES[role].some((p) => p.key === v)
          ? v
          : DEFAULTS.polices[role],
      (role) => DEFAULTS.polices[role],
    ),
    policesPerso: roles(
      o.policesPerso,
      (_role, v) => v.slice(0, 64),
      () => '',
    ),

    largeurTexte:
      Number(o.largeurTexte) === 0
        ? 0
        : integer(o.largeurTexte, DEFAULTS.largeurTexte, 480, 1600),

    largeurSidebar: integer(
      o.largeurSidebar,
      DEFAULTS.largeurSidebar,
      SIDEBAR_WIDTH.min,
      SIDEBAR_WIDTH.max,
    ),

    sidebarPliee: boolean(o.sidebarPliee, DEFAULTS.sidebarPliee),
    panneauDroitPlie: boolean(o.panneauDroitPlie, DEFAULTS.panneauDroitPlie),
    sidebarViewsFolded: boolean(o.sidebarViewsFolded, DEFAULTS.sidebarViewsFolded),
    sidebarViewsHidden: hiddenViews(o.sidebarViewsHidden),

    audio: boolean(o.audio, DEFAULTS.audio),
    transcription: boolean(o.transcription, DEFAULTS.transcription),
    extraction: boolean(o.extraction, DEFAULTS.extraction),
    cells: boolean(o.cells, DEFAULTS.cells),
    vscodeShortcuts: boolean(o.vscodeShortcuts, DEFAULTS.vscodeShortcuts),
    captureRapide: boolean(o.captureRapide, DEFAULTS.captureRapide),
    raccourciCapture:
      typeof o.raccourciCapture === 'string' && o.raccourciCapture.trim()
        ? o.raccourciCapture.trim()
        : DEFAULTS.raccourciCapture,
    editeurCode: oneOf(EDITEURS_INTERNE, wasSystem(o.editeurCode), DEFAULTS.editeurCode),
    calendriers: calendriers(o.calendriers),
    calendrierMinutes: integer(o.calendrierMinutes, DEFAULTS.calendrierMinutes, 0, 1440),
    vaults: vaults(o.vaults),
    coffreActif: typeof o.coffreActif === 'string' ? o.coffreActif : '',
    bandeauNote: boolean(o.bandeauNote, DEFAULTS.bandeauNote),
    blocsHub: boolean(o.blocsHub, DEFAULTS.blocsHub),
    diagrammes: boolean(o.diagrammes, DEFAULTS.diagrammes),
    rechercheSemantique: boolean(o.rechercheSemantique, DEFAULTS.rechercheSemantique),
    modeleEmbedding:
      typeof o.modeleEmbedding === 'string' && o.modeleEmbedding.trim()
        ? o.modeleEmbedding.trim()
        : DEFAULTS.modeleEmbedding,

    langueUI: oneOf(UI_LANGUAGES, o.langueUI, DEFAULTS.langueUI),
    formatageAuto: boolean(o.formatageAuto, DEFAULTS.formatageAuto),
    formatRules: formatRules(o.formatRules),
    lintNotes: boolean(o.lintNotes, DEFAULTS.lintNotes),
    callouts: callouts(o.callouts),
    modeNoteDefaut: oneOf(NOTE_MODES, o.modeNoteDefaut, DEFAULTS.modeNoteDefaut),
    langueTranscription: oneOf(
      LANGUAGES,
      o.langueTranscription,
      DEFAULTS.langueTranscription,
    ),
    moteurExtraction: oneOf(ENGINES, o.moteurExtraction, DEFAULTS.moteurExtraction),
    modeleWhisper:
      typeof o.modeleWhisper === 'string' ? o.modeleWhisper : DEFAULTS.modeleWhisper,
    diarisation: boolean(o.diarisation, DEFAULTS.diarisation),
    modeleSegmentation:
      typeof o.modeleSegmentation === 'string' ? o.modeleSegmentation : '',
    modeleEmpreinte: typeof o.modeleEmpreinte === 'string' ? o.modeleEmpreinte : '',
    ollamaModel:
      typeof o.ollamaModel === 'string' && o.ollamaModel.trim()
        ? o.ollamaModel
        : DEFAULTS.ollamaModel,
    dormantThreshold: integer(o.dormantThreshold, DEFAULTS.dormantThreshold, 1, 365),
    seuilArchive: integer(o.seuilArchive, DEFAULTS.seuilArchive, 7, 3650),
    projectLimit: integer(o.projectLimit, DEFAULTS.projectLimit, 1, 100),
    projectLimitMode: oneOf(LIMIT_MODES, o.projectLimitMode, DEFAULTS.projectLimitMode),
    cadenceRevue: integer(o.cadenceRevue, DEFAULTS.cadenceRevue, 1, 90),
    cadenceRevueUnite: oneOf(
      CADENCE_UNITS,
      o.cadenceRevueUnite,
      DEFAULTS.cadenceRevueUnite,
    ),
    seuilInbox: integer(o.seuilInbox, DEFAULTS.seuilInbox, 1, 90),
    derniereRevue: typeof o.derniereRevue === 'string' ? o.derniereRevue : '',
    lastSeenVersion: typeof o.lastSeenVersion === 'string' ? o.lastSeenVersion : '',
    variables: variables(o.variables),
  }
}

/** A vault with no id or no path cannot be opened, so it is dropped. */
function vaults(raw: unknown): Vault[] {
  if (!Array.isArray(raw)) return []
  return raw
    .filter((c): c is Record<string, unknown> => typeof c === 'object' && c !== null)
    .map((c) => ({
      id: String(c.id ?? '').replace(/[^a-z0-9_-]/gi, ''),
      name: String(c.name ?? '').trim() || 'Vault',
      path: String(c.path ?? '').trim(),
    }))
    .filter((c) => c.id && c.path)
}

const ROLES: FontRole[] = ['interface', 'notes', 'code']

/** Validates all three roles at once, each falling back to its default. */
function roles(
  raw: unknown,
  commit: (role: FontRole, value: string) => string,
  defaut: (role: FontRole) => string,
): Record<FontRole, string> {
  const o = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<
    string,
    unknown
  >
  return Object.fromEntries(
    ROLES.map((role) => [
      role,
      typeof o[role] === 'string' ? commit(role, o[role] as string) : defaut(role),
    ]),
  ) as Record<FontRole, string>
}

/** Each rule falls back to its default, so a partial object stays usable. */
function formatRules(raw: unknown): FormatRules {
  const o =
    typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {}
  const out = { ...DEFAULT_RULES }
  for (const k of Object.keys(DEFAULT_RULES) as (keyof FormatRules)[]) {
    out[k] = boolean(o[k], DEFAULT_RULES[k])
  }
  return out
}

/** A callout with no usable type is dropped rather than kept around inert. */
function callouts(raw: unknown): Callout[] {
  if (!Array.isArray(raw)) return []
  return raw
    .filter((e): e is Record<string, unknown> => typeof e === 'object' && e !== null)
    .map((e) => ({
      type: String(e.type ?? '')
        .trim()
        .toLowerCase(),
      couleur: String(e.couleur ?? '').trim(),
      icone: String(e.icone ?? '')
        .trim()
        .slice(0, 2),
    }))
    .filter((e) => TYPE_VALIDE.test(e.type) && e.couleur)
}

/** Only string values: what reaches a cell must survive a JSON round trip. */
function variables(raw: unknown): Record<string, string> {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return {}
  return Object.fromEntries(
    Object.entries(raw as Record<string, unknown>)
      .filter(([name]) => /^[A-Za-z_$][\w$]*$/.test(name))
      .map(([name, v]) => [name, String(v)]),
  )
}

/** A calendar with no usable URL is dropped rather than kept around inert. */
function calendriers(raw: unknown): Calendar[] {
  if (!Array.isArray(raw)) return []
  return raw
    .filter((c): c is Record<string, unknown> => typeof c === 'object' && c !== null)
    .map((c) => ({
      id: String(c.id ?? ''),
      name: String(c.name ?? '').trim() || 'Calendar',
      url: String(c.url ?? '').trim(),
      active: typeof c.active === 'boolean' ? c.active : true,
    }))
    .filter((c) => c.id && /^https?:\/\//i.test(c.url))
}

export function load(): Settings {
  try {
    return normalise(JSON.parse(localStorage.getItem(CLE) ?? '{}'))
  } catch {
    // Corrupted configuration: start from the defaults rather than refuse to run.
    return { ...DEFAULTS }
  }
}

export const save = (r: Settings): void => localStorage.setItem(CLE, JSON.stringify(r))

/**
 * Applies the visual settings to the document.
 *
 * `data-theme` is absent in system mode: that is what lets
 * `prefers-color-scheme` decide. The custom theme sets the requested base and
 * then overrides the redefined tokens, so the rest stays coherent.
 */
export function apply(r: Settings, root: HTMLElement): void {
  // Start from a clean slate: without this, a token removed from the palette
  // would stay stuck on the document until the next reload.
  for (const j of TOKENS) root.style.removeProperty(`--th-${j}`)

  if (r.theme === 'system') {
    root.removeAttribute('data-theme')
  } else {
    const base = r.theme === 'custom' ? r.baseCustom : r.theme
    root.setAttribute('data-theme', base === 'sombre' ? 'dark' : 'light')
  }

  if (r.theme === 'custom') {
    for (const [token, value] of Object.entries(r.palette)) {
      if (value) root.style.setProperty(`--th-${token}`, value)
    }
  }

  root.style.setProperty('--th-accent', r.accent)
  for (const role of ROLES) {
    root.style.setProperty(
      `--police-${role}`,
      stackOf(role, r.polices[role], r.policesPerso[role]),
    )
  }

  root.style.setProperty(
    '--largeur-texte',
    r.largeurTexte ? `${r.largeurTexte}px` : '100%',
  )
  /**
   * **Scoped to note content, never to the whole document.**
   *
   * Setting `root.style.fontSize` rescaled every `rem` in the application,
   * so the settings panel itself grew while the slider was being dragged —
   * the control moved out from under the pointer. A note's text size is a
   * reading preference; it has no business resizing the menus.
   */
  root.style.setProperty('--taille-note', `${r.tailleTexte}px`)

  /*
   * Callouts go through a generated stylesheet: one rule per type, which no
   * inline style can do from a pure Markdown render. The element is reused,
   * never stacked.
   */
  const doc = root.ownerDocument
  const id = 'callouts-perso'
  const sheet =
    doc.getElementById(id) ??
    doc.head.appendChild(Object.assign(doc.createElement('style'), { id }))
  sheet.textContent = calloutCss(resolveCallouts(r.callouts))
}
