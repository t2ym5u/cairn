/**
 * Interface translation.
 *
 * **The interface translates; the file format does not.** ADR-0012 drew the
 * line between what is code and what lives on disk; this module draws the one
 * between what follows the user's language and what is part of the vault.
 * Frontmatter keys (`titre`, `statut`), field values (`actif`, `a-faire`) and
 * the `hub` query grammar stay French in every language: they are written into
 * the user's notes and read by Obsidian, so translating them per-user would
 * make a vault unportable and break ADR-0001.
 *
 * Home-grown rather than vue-i18n: what is actually needed — lookup,
 * interpolation, a plural rule and a fallback — is eighty tested lines, and a
 * dependency would have to earn an ADR of its own for no gain. The one thing
 * worth getting right is the plural rule, and it genuinely differs between the
 * two languages.
 */

export const LANGUES_UI = ['systeme', 'fr', 'en'] as const
export type LangueUI = (typeof LANGUES_UI)[number]

/** The languages actually shipped. `systeme` resolves to one of these. */
export const LOCALES = ['fr', 'en'] as const
export type Locale = (typeof LOCALES)[number]

/** The language the vault's own vocabulary is written in. Never translated. */
export const LOCALE_SECOURS: Locale = 'fr'

export type Messages = Record<string, string>

/**
 * Resolves the effective language.
 *
 * `systeme` follows the browser, which in Tauri is the operating system's
 * setting. Anything unknown falls back rather than showing keys.
 */
export function resoudreLocale(choix: LangueUI, navigateur?: string): Locale {
  if (choix !== 'systeme') return choix
  const racine = (navigateur ?? '').toLowerCase().split('-')[0]
  return (LOCALES as readonly string[]).includes(racine)
    ? (racine as Locale)
    : LOCALE_SECOURS
}

/**
 * Picks between singular and plural forms separated by `|`.
 *
 * French and English disagree on zero: « 0 note » but “0 notes”. Encoding it
 * here is the whole reason this is a module and not a template literal.
 */
export function pluriel(formes: string[], n: number, locale: Locale): string {
  if (formes.length < 2) return formes[0] ?? ''
  const singulier = locale === 'fr' ? Math.abs(n) < 2 : Math.abs(n) === 1
  return singulier ? formes[0] : formes[1]
}

const PARAM = /\{(\w+)\}/g

/** Substitutes `{name}` placeholders. An unknown name is left as written. */
export const interpoler = (
  modele: string,
  params: Record<string, string | number> = {},
): string =>
  modele.replace(PARAM, (brut, nom) =>
    nom in params ? String(params[nom]) : brut,
  )

/**
 * Translates one key.
 *
 * A missing key falls back to the reference catalogue, then to the key itself.
 * Returning the key rather than an empty string is deliberate: a missing
 * translation must be visible, never silently blank.
 */
export function traduire(
  messages: Messages,
  secours: Messages,
  locale: Locale,
  cle: string,
  params: Record<string, string | number> = {},
): string {
  const modele = messages[cle] ?? secours[cle]
  if (modele === undefined) return cle
  const choisi = modele.includes('|')
    ? pluriel(
        modele.split('|').map((f) => f.trim()),
        Number(params.n ?? 0),
        locale,
      )
    : modele
  return interpoler(choisi, params)
}

export type Traducteur = (
  cle: string,
  params?: Record<string, string | number>,
) => string

/** Binds a catalogue into a `t()` ready to be handed to the components. */
export const traducteur =
  (messages: Messages, secours: Messages, locale: Locale): Traducteur =>
  (cle, params) =>
    traduire(messages, secours, locale, cle, params ?? {})

/* --------------------------------------------------------------- dates */

/**
 * Date and time formatting, in the interface's language.
 *
 * Hardcoded `'fr-FR'` was scattered across the views; it belongs here so one
 * language switch moves every date with it. The BCP-47 tag is derived from the
 * locale rather than stored: `fr` → `fr-FR`, `en` → `en-GB` — day before
 * month, 24-hour clock, which is what matches the rest of the interface.
 */
const ETIQUETTE: Record<Locale, string> = { fr: 'fr-FR', en: 'en-GB' }

export const etiquetteBcp47 = (locale: Locale): string => ETIQUETTE[locale]

/** A `YYYY-MM-DD` read at midday, so no timezone can shift the day. */
export const jourSur = (iso: string): Date => new Date(`${iso.slice(0, 10)}T12:00:00`)

export const formaterDate = (
  iso: string,
  locale: Locale,
  options: Intl.DateTimeFormatOptions,
): string => jourSur(iso).toLocaleDateString(ETIQUETTE[locale], options)

export const formaterHeure = (
  date: Date | number,
  locale: Locale,
): string =>
  new Date(date).toLocaleTimeString(ETIQUETTE[locale], {
    hour: '2-digit',
    minute: '2-digit',
  })
