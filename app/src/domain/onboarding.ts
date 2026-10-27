/**
 * First run: what to do when no vault has been chosen yet.
 *
 * An empty configuration is a normal starting state, not a failure — it must
 * never be shown as an error. The user is offered two paths: open an existing
 * Obsidian vault, or create one here.
 */
import decisionEn from '../seed/en/decision.md?raw'
import examplesEn from '../seed/en/examples.md?raw'
import templateChecklistEn from '../seed/en/template-checklist.md?raw'
import templateMeetingEn from '../seed/en/template-meeting.md?raw'
import decision from '../seed/decision.md?raw'
import examples from '../seed/examples.md?raw'
import templateChecklist from '../seed/template-checklist.md?raw'
import templateMeeting from '../seed/template-meeting.md?raw'
import type { Locale } from './i18n'

export type VaultShape = 'empty' | 'obsidian' | 'markdown'

/**
 * Tells what a chosen folder already holds.
 *
 * `obsidian` matters because it is the headline case: opening a vault someone
 * has been keeping for years, without touching anything in it.
 */
export function shapeOf(entries: string[]): VaultShape {
  if (entries.some((e) => e.startsWith('.obsidian/') || e === '.obsidian'))
    return 'obsidian'
  return entries.some((e) => e.toLowerCase().endsWith('.md')) ? 'markdown' : 'empty'
}

/**
 * Whether the folder is tracked by Git.
 *
 * This matters more than it looks. Cairn writes into the vault — frontmatter
 * edits, renames that rewrite every inbound link, tag merges across hundreds of
 * notes. Git is what makes those operations safe to undo, and it is the reason
 * working **in place** beats keeping a copy: a copy means two sources of truth
 * and guaranteed divergence, whereas Git means one source and a history.
 */
export const isTracked = (entries: string[]): boolean =>
  entries.some((e) => e === '.git' || e.startsWith('.git/'))

export interface SeedFile {
  path: string
  content: string
}

const today = (now: Date) => now.toISOString().slice(0, 10)

/**
 * The seed, per language.
 *
 * **Prose follows the interface language; the format does not.** The
 * frontmatter keys (`titre`, `cree`), the `_modeles/` folder — which the
 * application scans by name — and the `hub` query grammar inside the example
 * note stay French in both: they are the file format, and translating them
 * per user would make the vault unportable (ADR-0001, ADR-0012). The English
 * example note says so where a reader will wonder.
 */
const SEMENCES: Record<
  Locale,
  { chemin: string; titre: string; extra: string; corps: string }[]
> = {
  fr: [
    {
      chemin: '_modeles/compte-rendu.md',
      titre: 'Compte rendu de réunion',
      extra: 'pourType: reunion\n',
      corps: templateMeeting,
    },
    {
      chemin: '_modeles/checklist.md',
      titre: 'Checklist',
      extra: 'bloc: true\n',
      corps: templateChecklist,
    },
    {
      chemin: 'notes/coffre-markdown.md',
      titre: 'Le coffre reste du Markdown',
      extra: 'tags: [documentation]\n',
      corps: decision,
    },
    {
      chemin: 'notes/exemples-de-blocs.md',
      titre: 'Exemples de blocs',
      extra: 'tags: [documentation]\n',
      corps: examples,
    },
  ],
  en: [
    {
      chemin: '_modeles/meeting-notes.md',
      titre: 'Meeting notes',
      extra: 'pourType: reunion\n',
      corps: templateMeetingEn,
    },
    {
      chemin: '_modeles/checklist.md',
      titre: 'Checklist',
      extra: 'bloc: true\n',
      corps: templateChecklistEn,
    },
    {
      chemin: 'notes/coffre-markdown.md',
      titre: 'The vault stays Markdown',
      extra: 'tags: [documentation]\n',
      corps: decisionEn,
    },
    {
      chemin: 'notes/block-examples.md',
      titre: 'Block examples',
      extra: 'tags: [documentation]\n',
      corps: examplesEn,
    },
  ],
}

/**
 * Files written into a brand-new vault.
 *
 * Templates and one example note — **no fake projects or actions**. Seeding
 * invented data into someone's vault would corrupt the very indicators the
 * application exists to make trustworthy.
 */
export function seedFiles(now = new Date(), locale: Locale = 'fr'): SeedFile[] {
  const d = today(now)
  /**
   * Tout ce qui est semé est une `note`, et c'est une règle.
   *
   * Semer une décision ou un projet d'exemple ajouterait une unité au
   * compteur correspondant — et corromprait les indicateurs mêmes que
   * l'application existe pour rendre fiables. Les exemples **montrent** les
   * autres types ; ils n'en fabriquent pas.
   */
  const front = (title: string, extra = '') =>
    `---\ntype: note\ntitre: ${title}\n${extra}cree: ${d}\nmodifie: ${d}\n---\n`

  return SEMENCES[locale].map((f) => ({
    path: f.chemin,
    content: front(f.titre, f.extra) + f.corps,
  }))
}
