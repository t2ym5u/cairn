/**
 * Réglages de l'application.
 *
 * Tout est local et mono-utilisateur : `localStorage` suffit. Le chargement
 * tolère une configuration partielle ou corrompue — un réglage illisible
 * retombe sur son défaut plutôt que d'empêcher l'application de démarrer.
 */

import { EDITEURS as EDITEURS_INTERNE, type EditeurCode as EditeurCodeInterne } from './editeur-externe'
import { CHOIX, PERSONNALISE, pileDe, type RolePolice } from './polices'

export { CHOIX as POLICES, PERSONNALISE, type RolePolice } from './polices'

export const THEMES = ['systeme', 'clair', 'sombre', 'custom'] as const
export type Theme = (typeof THEMES)[number]

/**
 * Jetons exposés à la personnalisation. Volontairement restreint : les 25
 * jetons sémantiques couvrent des rôles dont la plupart se déduisent, et les
 * donner tous à régler produirait surtout des thèmes illisibles.
 */
export const JETONS = ['fond', 'surface', 'survol', 'texte', 'doux', 'bordure', 'lien'] as const
export type Jeton = (typeof JETONS)[number]

export const LIBELLE_JETON: Record<Jeton, string> = {
  fond: 'Arrière-plan',
  surface: 'Panneaux',
  survol: 'Survol',
  texte: 'Texte',
  doux: 'Texte secondaire',
  bordure: 'Bordures',
  lien: 'Liens',
}

export const MODES_NOTE = ['apercu', 'edition', 'source'] as const
export type ModeNote = (typeof MODES_NOTE)[number]

export const LANGUES = ['fr', 'en', 'de', 'es'] as const
export type Langue = (typeof LANGUES)[number]

export const MOTEURS = ['ollama', 'claude'] as const
export type Moteur = (typeof MOTEURS)[number]

export { EDITEURS, LIBELLE_EDITEUR, type EditeurCode } from './editeur-externe'

export interface Coffre {
  /** Identifiant local : sert de nom de fichier d'index. */
  id: string
  nom: string
  chemin: string
}

export interface Calendrier {
  /** Identifiant local, sans rapport avec le calendrier distant. */
  id: string
  nom: string
  /**
   * URL iCal secrète. C'est un secret en soi : quiconque l'a lit l'agenda.
   * Elle vit dans les réglages (données applicatives), jamais dans le coffre —
   * qui, lui, est versionné en Git.
   */
  url: string
  actif: boolean
}

export interface Reglages {
  // Apparence
  theme: Theme
  /** Palette de départ du thème personnalisé : les jetons non redéfinis en viennent. */
  baseCustom: 'clair' | 'sombre'
  /** Redéfinitions du thème personnalisé, en hexadécimal. */
  palette: Partial<Record<Jeton, string>>
  /** Couleur d'accent : links, barres, sélection. */
  accent: string
  /** Taille du texte en pixels, appliquée à la racine. */
  tailleTexte: number
  /** Largeur maximale du corps d'une note, en pixels. `0` = pleine largeur. */
  largeurTexte: number

  /** Police par rôle : clé du catalogue, ou `perso`. */
  polices: Record<RolePolice, string>
  /** Noms saisis à la main, utilisés quand la clé vaut `perso`. */
  policesPerso: Record<RolePolice, string>

  // État de l'interface, persisté pour survivre au redémarrage
  sidebarPliee: boolean

  // Fonctionnalités
  audio: boolean
  transcription: boolean
  extraction: boolean
  cellules: boolean
  /** Raccourcis d'édition calqués sur Visual Studio Code. */
  raccourcisVscode: boolean
  /** Capture rapide par raccourci global. */
  captureRapide: boolean
  /** Combinaison du raccourci global, au format Tauri. */
  raccourciCapture: string
  /** Éditeur ouvert par le bouton « Ouvrir le dépôt » d'un project. */
  editeurCode: EditeurCodeInterne

  /** Calendriers iCal affichés dans l'agenda. */
  calendriers: Calendrier[]

  /** Coffres connus. Un coffre = une frontière réelle, pas un rangement. */
  coffres: Coffre[]
  /** Identifiant du coffre ouvert. */
  coffreActif: string
  blocsHub: boolean
  /** Rendu des clôtures ```mermaid. */
  diagrammes: boolean
  rechercheSemantique: boolean

  // Préférences
  modeNoteDefaut: ModeNote
  langueTranscription: Langue
  moteurExtraction: Moteur
  modeleWhisper: string
  modeleOllama: string
  /** Seuil en jours au-delà duquel un projet est dit dormant. */
  seuilDormant: number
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
  cellules: true,
  raccourcisVscode: true,
  captureRapide: true,
  raccourciCapture: 'CommandOrControl+Shift+Space',
  editeurCode: 'vscode',
  calendriers: [],
  coffres: [],
  coffreActif: '',
  blocsHub: true,
  diagrammes: true,
  rechercheSemantique: false,

  modeNoteDefaut: 'apercu',
  langueTranscription: 'fr',
  moteurExtraction: 'ollama',
  modeleWhisper: '',
  modeleOllama: 'llama3.1',
  seuilDormant: 30,
}

const CLE = 'personal-hub.reglages'
const HEXA = /^#[0-9a-f]{6}$/i

const dans = <T>(valeurs: readonly T[], v: unknown, defaut: T): T =>
  valeurs.includes(v as T) ? (v as T) : defaut

const entier = (v: unknown, defaut: number, min: number, max: number): number => {
  const n = Number(v)
  return Number.isFinite(n) && n >= min && n <= max ? Math.round(n) : defaut
}

const booleen = (v: unknown, defaut: boolean): boolean =>
  typeof v === 'boolean' ? v : defaut

/** Valide un objet quelconque en réglages complets, champ par champ. */
export function normaliser(brut: unknown): Reglages {
  const o = (typeof brut === 'object' && brut !== null ? brut : {}) as Record<string, unknown>
  const palette: Partial<Record<Jeton, string>> = {}
  const brutPalette = (
    typeof o.palette === 'object' && o.palette !== null ? o.palette : {}
  ) as Record<string, unknown>
  for (const j of JETONS) {
    const v = brutPalette[j]
    // Un jeton illisible est simplement ignoré : il retombe sur la base.
    if (typeof v === 'string' && HEXA.test(v)) palette[j] = v
  }

  return {
    theme: dans(THEMES, o.theme, DEFAUTS.theme),
    baseCustom: dans(['clair', 'sombre'] as const, o.baseCustom, DEFAUTS.baseCustom),
    palette,
    accent: typeof o.accent === 'string' && HEXA.test(o.accent) ? o.accent : DEFAUTS.accent,
    tailleTexte: entier(o.tailleTexte, DEFAUTS.tailleTexte, 11, 24),
    // `0` est la valeur sentinelle « pleine largeur », hors de la plage usuelle.
    polices: roles(o.polices, (role, v) =>
      v === PERSONNALISE || CHOIX[role].some((p) => p.cle === v) ? v : DEFAUTS.polices[role],
      (role) => DEFAUTS.polices[role],
    ),
    policesPerso: roles(o.policesPerso, (_role, v) => v.slice(0, 64), () => ''),

    largeurTexte:
      Number(o.largeurTexte) === 0 ? 0 : entier(o.largeurTexte, DEFAUTS.largeurTexte, 480, 1600),

    sidebarPliee: booleen(o.sidebarPliee, DEFAUTS.sidebarPliee),

    audio: booleen(o.audio, DEFAUTS.audio),
    transcription: booleen(o.transcription, DEFAUTS.transcription),
    extraction: booleen(o.extraction, DEFAUTS.extraction),
    cellules: booleen(o.cellules, DEFAUTS.cellules),
    raccourcisVscode: booleen(o.raccourcisVscode, DEFAUTS.raccourcisVscode),
    captureRapide: booleen(o.captureRapide, DEFAUTS.captureRapide),
    raccourciCapture:
      typeof o.raccourciCapture === 'string' && o.raccourciCapture.trim()
        ? o.raccourciCapture.trim()
        : DEFAUTS.raccourciCapture,
    editeurCode: dans(EDITEURS_INTERNE, o.editeurCode, DEFAUTS.editeurCode),
    calendriers: calendriers(o.calendriers),
    coffres: coffres(o.coffres),
    coffreActif: typeof o.coffreActif === 'string' ? o.coffreActif : '',
    blocsHub: booleen(o.blocsHub, DEFAUTS.blocsHub),
    diagrammes: booleen(o.diagrammes, DEFAUTS.diagrammes),
    rechercheSemantique: booleen(o.rechercheSemantique, DEFAUTS.rechercheSemantique),

    modeNoteDefaut: dans(MODES_NOTE, o.modeNoteDefaut, DEFAUTS.modeNoteDefaut),
    langueTranscription: dans(LANGUES, o.langueTranscription, DEFAUTS.langueTranscription),
    moteurExtraction: dans(MOTEURS, o.moteurExtraction, DEFAUTS.moteurExtraction),
    modeleWhisper: typeof o.modeleWhisper === 'string' ? o.modeleWhisper : DEFAUTS.modeleWhisper,
    modeleOllama: typeof o.modeleOllama === 'string' && o.modeleOllama.trim()
      ? o.modeleOllama
      : DEFAUTS.modeleOllama,
    seuilDormant: entier(o.seuilDormant, DEFAUTS.seuilDormant, 1, 365),
  }
}

/** Un coffre sans identifiant ni chemin n'est pas ouvrable : on l'écarte. */
function coffres(brut: unknown): Coffre[] {
  if (!Array.isArray(brut)) return []
  return brut
    .filter((c): c is Record<string, unknown> => typeof c === 'object' && c !== null)
    .map((c) => ({
      id: String(c.id ?? '').replace(/[^a-z0-9_-]/gi, ''),
      nom: String(c.nom ?? '').trim() || 'Coffre',
      chemin: String(c.chemin ?? '').trim(),
    }))
    .filter((c) => c.id && c.chemin)
}

const ROLES: RolePolice[] = ['interface', 'notes', 'code']

/** Valide les trois rôles d'un coup, chacun retombant sur son défaut. */
function roles(
  brut: unknown,
  valider: (role: RolePolice, valeur: string) => string,
  defaut: (role: RolePolice) => string,
): Record<RolePolice, string> {
  const o = (typeof brut === 'object' && brut !== null ? brut : {}) as Record<string, unknown>
  return Object.fromEntries(
    ROLES.map((role) => [
      role,
      typeof o[role] === 'string' ? valider(role, o[role] as string) : defaut(role),
    ]),
  ) as Record<RolePolice, string>
}

/** Un calendrier sans URL exploitable est écarté plutôt que conservé inerte. */
function calendriers(brut: unknown): Calendrier[] {
  if (!Array.isArray(brut)) return []
  return brut
    .filter((c): c is Record<string, unknown> => typeof c === 'object' && c !== null)
    .map((c) => ({
      id: String(c.id ?? ''),
      nom: String(c.nom ?? '').trim() || 'Calendrier',
      url: String(c.url ?? '').trim(),
      actif: typeof c.actif === 'boolean' ? c.actif : true,
    }))
    .filter((c) => c.id && /^https?:\/\//i.test(c.url))
}

export function charger(): Reglages {
  try {
    return normaliser(JSON.parse(localStorage.getItem(CLE) ?? '{}'))
  } catch {
    // Configuration corrompue : on repart des défauts plutôt que de bloquer.
    return { ...DEFAUTS }
  }
}

export const enregistrer = (r: Reglages): void =>
  localStorage.setItem(CLE, JSON.stringify(r))

/**
 * Applique les réglages visuels au document.
 *
 * `data-theme` est absent en mode système : c'est ce qui laisse
 * `prefers-color-scheme` décider. Le thème personnalisé pose la base demandée
 * puis écrase les jetons redéfinis — les autres restent donc cohérents.
 */
export function appliquer(r: Reglages, racine: HTMLElement): void {
  // Repartir d'une ardoise nette : sans cela, un jeton retiré de la palette
  // resterait collé au document jusqu'au rechargement.
  for (const j of JETONS) racine.style.removeProperty(`--th-${j}`)

  if (r.theme === 'systeme') {
    racine.removeAttribute('data-theme')
  } else {
    const base = r.theme === 'custom' ? r.baseCustom : r.theme
    racine.setAttribute('data-theme', base === 'sombre' ? 'dark' : 'light')
  }

  if (r.theme === 'custom') {
    for (const [jeton, valeur] of Object.entries(r.palette)) {
      if (valeur) racine.style.setProperty(`--th-${jeton}`, valeur)
    }
  }

  racine.style.setProperty('--th-accent', r.accent)
  for (const role of ROLES) {
    racine.style.setProperty(
      `--police-${role}`,
      pileDe(role, r.polices[role], r.policesPerso[role]),
    )
  }

  racine.style.setProperty(
    '--largeur-texte',
    r.largeurTexte ? `${r.largeurTexte}px` : '100%',
  )
  racine.style.fontSize = `${r.tailleTexte}px`
}
