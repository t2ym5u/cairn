/**
 * Application settings.
 *
 * Everything is local and single-user, so `localStorage` is enough. Loading
 * tolerates a partial or corrupted configuration — an unreadable setting falls
 * back to its default rather than keeping the application from starting.
 */

import {
  EDITEURS as EDITEURS_INTERNE,
  type EditeurCode as EditeurCodeInterne,
} from './external-editor'
import { CHOIX, PERSONNALISE, pileDe, type RolePolice } from './fonts'
import { cssDesEncadres, resoudreEncadres, TYPE_VALIDE, type Encadre } from './callouts'
import {
  REGLES_PAR_DEFAUT,
  type ReglesFormat,
} from '../features/formatting/domain/format'
import { LANGUES_UI, type LangueUI } from './i18n'

export { CHOIX as POLICES, PERSONNALISE, type RolePolice } from './fonts'

export const THEMES = ['systeme', 'clair', 'sombre', 'custom'] as const
export type Theme = (typeof THEMES)[number]

/**
 * Tokens exposed for customisation. Deliberately narrow: most of the 25
 * semantic tokens cover roles that follow from the others, and handing them
 * all over would mostly produce unreadable themes.
 */
export const JETONS = [
  'fond',
  'surface',
  'survol',
  'texte',
  'doux',
  'bordure',
  'lien',
] as const
export type Jeton = (typeof JETONS)[number]

export const LIBELLE_JETON: Record<Jeton, string> = {
  fond: 'jeton.fond',
  surface: 'jeton.surface',
  survol: 'jeton.survol',
  texte: 'jeton.texte',
  doux: 'jeton.doux',
  bordure: 'jeton.bordure',
  lien: 'jeton.lien',
}

export const MODES_NOTE = ['apercu', 'edition', 'source'] as const
export type ModeNote = (typeof MODES_NOTE)[number]

export const LANGUES = ['fr', 'en', 'de', 'es'] as const
export type Langue = (typeof LANGUES)[number]

export const MOTEURS = ['ollama', 'claude'] as const
export type Moteur = (typeof MOTEURS)[number]

export { EDITEURS, LIBELLE_EDITEUR, type EditeurCode } from './external-editor'

export interface Coffre {
  /** Identifiant local : sert de nom de fichier d'index. */
  id: string
  name: string
  path: string
}

export interface Calendrier {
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

export interface Reglages {
  // Apparence
  theme: Theme
  /** Starting palette for the custom theme; tokens left alone come from it. */
  baseCustom: 'clair' | 'sombre'
  /** Custom-theme overrides, as hex colours. */
  palette: Partial<Record<Jeton, string>>
  /** Accent colour: links, bars, selection. */
  accent: string
  /** Text size in pixels, applied at the document root. */
  tailleTexte: number
  /** Maximum width of a note body, in pixels. `0` means full width. */
  largeurTexte: number

  /** Font per role: a catalogue key, or `perso` for a hand-typed one. */
  polices: Record<RolePolice, string>
  /** Hand-typed family names, used when the key is `perso`. */
  policesPerso: Record<RolePolice, string>

  // Interface state, persisted so it survives a restart
  sidebarPliee: boolean

  // Features
  audio: boolean
  transcription: boolean
  extraction: boolean
  cells: boolean
  /** Editing shortcuts modelled on Visual Studio Code. */
  raccourcisVscode: boolean
  /** Capture rapide par raccourci global. */
  captureRapide: boolean
  /** Global shortcut combination, in Tauri's notation. */
  raccourciCapture: string
  /** Editor opened by a project's « Ouvrir le dépôt » button. */
  editeurCode: EditeurCodeInterne

  /** iCal calendars merged into the agenda. */
  calendriers: Calendrier[]
  /** Minutes between two automatic calendar fetches. Zero disables them. */
  calendrierMinutes: number

  /** Known vaults. A vault means a real boundary, not a tidying preference. */
  vaults: Coffre[]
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
  langueUI: LangueUI
  /**
   * Normalise a note's Markdown when it is saved.
   *
   * Writing into the user's files on every save is only acceptable because
   * the rules are conservative, converge — a second pass changes nothing —
   * and the vault is under Git (ADR-0001).
   */
  formatageAuto: boolean
  /** Which normalisation rules run. */
  reglesFormat: ReglesFormat
  /** Report problems a note cannot fix on its own: dead links, duplicates. */
  lintNotes: boolean
  /**
   * Callout types added or redefined by the user.
   *
   * The marker stays in the note whatever the style: a type whose definition
   * is removed falls back to the plain quote it already was.
   */
  encadres: Encadre[]
  modeNoteDefaut: ModeNote
  langueTranscription: Langue
  moteurExtraction: Moteur
  modeleWhisper: string
  /** Speaker diarisation. Off by default: it needs two models to be fetched. */
  diarisation: boolean
  /** Path to the pyannote segmentation ONNX model. */
  modeleSegmentation: string
  /** Path to the speaker-embedding ONNX model. */
  modeleEmpreinte: string
  modeleOllama: string
  /** Days of inactivity after which a project counts as dormant. */
  seuilDormant: number
  /** Days after which a settled note is proposed for archiving. */
  seuilArchive: number

  /**
   * How many projects may be active at once.
   *
   * **A refusal, not a warning** (ADR-0014). The number is adjustable because
   * a limit nobody chose is a limit everybody works around; what is not
   * adjustable is that there is one.
   */
  limiteProjets: number
  /** Days between two reviews. */
  cadenceRevue: number
  /** Days after which an untriaged capture becomes an alert. */
  seuilInbox: number
  /** ISO day of the last review. Empty while there has never been one. */
  derniereRevue: string
  /**
   * Values handed to every code cell of the vault, as `vars`.
   *
   * In the settings rather than in a note, so they stay out of Git — but
   * stored in clear all the same. A real secret belongs in the Keychain.
   */
  variables: Record<string, string>
}

export const DEFAUTS: Reglages = {
  theme: 'systeme',
  baseCustom: 'clair',
  palette: {},
  accent: '#2a78d6',
  tailleTexte: 16,
  largeurTexte: 720,
  polices: { interface: 'systeme', notes: 'systeme', code: 'systeme' },
  policesPerso: { interface: '', notes: '', code: '' },

  sidebarPliee: false,

  audio: true,
  transcription: true,
  extraction: true,
  cells: true,
  raccourcisVscode: true,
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

  langueUI: 'systeme',
  formatageAuto: true,
  reglesFormat: { ...REGLES_PAR_DEFAUT },
  lintNotes: true,
  encadres: [],
  modeNoteDefaut: 'apercu',
  langueTranscription: 'fr',
  moteurExtraction: 'ollama',
  modeleWhisper: '',
  diarisation: false,
  modeleSegmentation: '',
  modeleEmpreinte: '',
  modeleOllama: 'llama3.1',
  seuilDormant: 30,
  seuilArchive: 180,
  limiteProjets: 5,
  cadenceRevue: 7,
  seuilInbox: 3,
  derniereRevue: '',
  variables: {},
}

const CLE = 'personal-hub.reglages'
const HEXA = /^#[0-9a-f]{6}$/i

const dans = <T>(values: readonly T[], v: unknown, defaut: T): T =>
  values.includes(v as T) ? (v as T) : defaut

const entier = (v: unknown, defaut: number, min: number, max: number): number => {
  const n = Number(v)
  return Number.isFinite(n) && n >= min && n <= max ? Math.round(n) : defaut
}

const booleen = (v: unknown, defaut: boolean): boolean =>
  typeof v === 'boolean' ? v : defaut

/** Validates any object into complete settings, field by field. */
export function normalise(raw: unknown): Reglages {
  const o = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<
    string,
    unknown
  >
  const palette: Partial<Record<Jeton, string>> = {}
  const brutPalette = (
    typeof o.palette === 'object' && o.palette !== null ? o.palette : {}
  ) as Record<string, unknown>
  for (const j of JETONS) {
    const v = brutPalette[j]
    // An unreadable token is simply dropped: it falls back to the base palette.
    if (typeof v === 'string' && HEXA.test(v)) palette[j] = v
  }

  return {
    theme: dans(THEMES, o.theme, DEFAUTS.theme),
    baseCustom: dans(['clair', 'sombre'] as const, o.baseCustom, DEFAUTS.baseCustom),
    palette,
    accent:
      typeof o.accent === 'string' && HEXA.test(o.accent) ? o.accent : DEFAUTS.accent,
    tailleTexte: entier(o.tailleTexte, DEFAUTS.tailleTexte, 11, 24),
    // `0` is the sentinel for full width, deliberately outside the usual range.
    polices: roles(
      o.polices,
      (role, v) =>
        v === PERSONNALISE || CHOIX[role].some((p) => p.key === v)
          ? v
          : DEFAUTS.polices[role],
      (role) => DEFAUTS.polices[role],
    ),
    policesPerso: roles(
      o.policesPerso,
      (_role, v) => v.slice(0, 64),
      () => '',
    ),

    largeurTexte:
      Number(o.largeurTexte) === 0
        ? 0
        : entier(o.largeurTexte, DEFAUTS.largeurTexte, 480, 1600),

    sidebarPliee: booleen(o.sidebarPliee, DEFAUTS.sidebarPliee),

    audio: booleen(o.audio, DEFAUTS.audio),
    transcription: booleen(o.transcription, DEFAUTS.transcription),
    extraction: booleen(o.extraction, DEFAUTS.extraction),
    cells: booleen(o.cells, DEFAUTS.cells),
    raccourcisVscode: booleen(o.raccourcisVscode, DEFAUTS.raccourcisVscode),
    captureRapide: booleen(o.captureRapide, DEFAUTS.captureRapide),
    raccourciCapture:
      typeof o.raccourciCapture === 'string' && o.raccourciCapture.trim()
        ? o.raccourciCapture.trim()
        : DEFAUTS.raccourciCapture,
    editeurCode: dans(EDITEURS_INTERNE, o.editeurCode, DEFAUTS.editeurCode),
    calendriers: calendriers(o.calendriers),
    calendrierMinutes: entier(o.calendrierMinutes, DEFAUTS.calendrierMinutes, 0, 1440),
    vaults: vaults(o.vaults),
    coffreActif: typeof o.coffreActif === 'string' ? o.coffreActif : '',
    bandeauNote: booleen(o.bandeauNote, DEFAUTS.bandeauNote),
    blocsHub: booleen(o.blocsHub, DEFAUTS.blocsHub),
    diagrammes: booleen(o.diagrammes, DEFAUTS.diagrammes),
    rechercheSemantique: booleen(o.rechercheSemantique, DEFAUTS.rechercheSemantique),
    modeleEmbedding:
      typeof o.modeleEmbedding === 'string' && o.modeleEmbedding.trim()
        ? o.modeleEmbedding.trim()
        : DEFAUTS.modeleEmbedding,

    langueUI: dans(LANGUES_UI, o.langueUI, DEFAUTS.langueUI),
    formatageAuto: booleen(o.formatageAuto, DEFAUTS.formatageAuto),
    reglesFormat: reglesFormat(o.reglesFormat),
    lintNotes: booleen(o.lintNotes, DEFAUTS.lintNotes),
    encadres: encadres(o.encadres),
    modeNoteDefaut: dans(MODES_NOTE, o.modeNoteDefaut, DEFAUTS.modeNoteDefaut),
    langueTranscription: dans(
      LANGUES,
      o.langueTranscription,
      DEFAUTS.langueTranscription,
    ),
    moteurExtraction: dans(MOTEURS, o.moteurExtraction, DEFAUTS.moteurExtraction),
    modeleWhisper:
      typeof o.modeleWhisper === 'string' ? o.modeleWhisper : DEFAUTS.modeleWhisper,
    diarisation: booleen(o.diarisation, DEFAUTS.diarisation),
    modeleSegmentation:
      typeof o.modeleSegmentation === 'string' ? o.modeleSegmentation : '',
    modeleEmpreinte: typeof o.modeleEmpreinte === 'string' ? o.modeleEmpreinte : '',
    modeleOllama:
      typeof o.modeleOllama === 'string' && o.modeleOllama.trim()
        ? o.modeleOllama
        : DEFAUTS.modeleOllama,
    seuilDormant: entier(o.seuilDormant, DEFAUTS.seuilDormant, 1, 365),
    seuilArchive: entier(o.seuilArchive, DEFAUTS.seuilArchive, 7, 3650),
    limiteProjets: entier(o.limiteProjets, DEFAUTS.limiteProjets, 1, 50),
    cadenceRevue: entier(o.cadenceRevue, DEFAUTS.cadenceRevue, 1, 90),
    seuilInbox: entier(o.seuilInbox, DEFAUTS.seuilInbox, 1, 90),
    derniereRevue: typeof o.derniereRevue === 'string' ? o.derniereRevue : '',
    variables: variables(o.variables),
  }
}

/** A vault with no id or no path cannot be opened, so it is dropped. */
function vaults(raw: unknown): Coffre[] {
  if (!Array.isArray(raw)) return []
  return raw
    .filter((c): c is Record<string, unknown> => typeof c === 'object' && c !== null)
    .map((c) => ({
      id: String(c.id ?? '').replace(/[^a-z0-9_-]/gi, ''),
      name: String(c.name ?? '').trim() || 'Coffre',
      path: String(c.path ?? '').trim(),
    }))
    .filter((c) => c.id && c.path)
}

const ROLES: RolePolice[] = ['interface', 'notes', 'code']

/** Validates all three roles at once, each falling back to its default. */
function roles(
  raw: unknown,
  valider: (role: RolePolice, value: string) => string,
  defaut: (role: RolePolice) => string,
): Record<RolePolice, string> {
  const o = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<
    string,
    unknown
  >
  return Object.fromEntries(
    ROLES.map((role) => [
      role,
      typeof o[role] === 'string' ? valider(role, o[role] as string) : defaut(role),
    ]),
  ) as Record<RolePolice, string>
}

/** Each rule falls back to its default, so a partial object stays usable. */
function reglesFormat(raw: unknown): ReglesFormat {
  const o =
    typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {}
  const out = { ...REGLES_PAR_DEFAUT }
  for (const k of Object.keys(REGLES_PAR_DEFAUT) as (keyof ReglesFormat)[]) {
    out[k] = booleen(o[k], REGLES_PAR_DEFAUT[k])
  }
  return out
}

/** A callout with no usable type is dropped rather than kept around inert. */
function encadres(raw: unknown): Encadre[] {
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
      .filter(([nom]) => /^[A-Za-z_$][\w$]*$/.test(nom))
      .map(([nom, v]) => [nom, String(v)]),
  )
}

/** A calendar with no usable URL is dropped rather than kept around inert. */
function calendriers(raw: unknown): Calendrier[] {
  if (!Array.isArray(raw)) return []
  return raw
    .filter((c): c is Record<string, unknown> => typeof c === 'object' && c !== null)
    .map((c) => ({
      id: String(c.id ?? ''),
      name: String(c.name ?? '').trim() || 'Calendrier',
      url: String(c.url ?? '').trim(),
      active: typeof c.active === 'boolean' ? c.active : true,
    }))
    .filter((c) => c.id && /^https?:\/\//i.test(c.url))
}

export function load(): Reglages {
  try {
    return normalise(JSON.parse(localStorage.getItem(CLE) ?? '{}'))
  } catch {
    // Corrupted configuration: start from the defaults rather than refuse to run.
    return { ...DEFAUTS }
  }
}

export const save = (r: Reglages): void => localStorage.setItem(CLE, JSON.stringify(r))

/**
 * Applies the visual settings to the document.
 *
 * `data-theme` is absent in system mode: that is what lets
 * `prefers-color-scheme` decide. The custom theme sets the requested base and
 * then overrides the redefined tokens, so the rest stays coherent.
 */
export function apply(r: Reglages, root: HTMLElement): void {
  // Start from a clean slate: without this, a token removed from the palette
  // would stay stuck on the document until the next reload.
  for (const j of JETONS) root.style.removeProperty(`--th-${j}`)

  if (r.theme === 'systeme') {
    root.removeAttribute('data-theme')
  } else {
    const base = r.theme === 'custom' ? r.baseCustom : r.theme
    root.setAttribute('data-theme', base === 'sombre' ? 'dark' : 'light')
  }

  if (r.theme === 'custom') {
    for (const [jeton, value] of Object.entries(r.palette)) {
      if (value) root.style.setProperty(`--th-${jeton}`, value)
    }
  }

  root.style.setProperty('--th-accent', r.accent)
  for (const role of ROLES) {
    root.style.setProperty(
      `--police-${role}`,
      pileDe(role, r.polices[role], r.policesPerso[role]),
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
   * Les encadrés passent par une feuille générée : une règle par type, ce
   * qu'aucun style en ligne ne peut faire depuis un rendu Markdown pur.
   * L'élément est réutilisé, jamais empilé.
   */
  const doc = root.ownerDocument
  const id = 'encadres-perso'
  const feuille =
    doc.getElementById(id) ??
    doc.head.appendChild(Object.assign(doc.createElement('style'), { id }))
  feuille.textContent = cssDesEncadres(resoudreEncadres(r.encadres))
}
