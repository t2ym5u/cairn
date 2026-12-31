/**
 * First run: what to do when no vault has been chosen yet.
 *
 * An empty configuration is a normal starting state, not a failure — it must
 * never be shown as an error. The user is offered two paths: open an existing
 * Obsidian vault, or create one here.
 */
import decisionEn from '../seed/en/decision.md?raw'
import examplesEn from '../seed/en/examples.md?raw'
import methodEn from '../seed/en/method.md?raw'
import templateChecklistEn from '../seed/en/template-checklist.md?raw'
import templateMeetingEn from '../seed/en/template-meeting.md?raw'
import decision from '../seed/decision.md?raw'
import examples from '../seed/examples.md?raw'
import method from '../seed/method.md?raw'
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
const SEEDS: Record<
  Locale,
  { path: string; titre: string; extra: string; corps: string }[]
> = {
  fr: [
    {
      path: '_modeles/compte-rendu.md',
      titre: 'Compte rendu de réunion',
      extra: 'pourType: reunion\n',
      corps: templateMeeting,
    },
    {
      path: '_modeles/checklist.md',
      titre: 'Checklist',
      extra: 'bloc: true\n',
      corps: templateChecklist,
    },
    {
      path: 'notes/coffre-markdown.md',
      titre: 'Le coffre reste du Markdown',
      extra: 'tags: [documentation]\n',
      corps: decision,
    },
    {
      path: 'notes/exemples-de-blocs.md',
      titre: 'Exemples de blocs',
      extra: 'tags: [documentation]\n',
      corps: examples,
    },
    {
      path: 'notes/methode-de-travail.md',
      titre: 'Méthode de travail',
      extra: 'tags: [documentation]\n',
      corps: method,
    },
  ],
  en: [
    {
      path: '_modeles/meeting-notes.md',
      titre: 'Meeting notes',
      extra: 'pourType: reunion\n',
      corps: templateMeetingEn,
    },
    {
      path: '_modeles/checklist.md',
      titre: 'Checklist',
      extra: 'bloc: true\n',
      corps: templateChecklistEn,
    },
    {
      path: 'notes/coffre-markdown.md',
      titre: 'The vault stays Markdown',
      extra: 'tags: [documentation]\n',
      corps: decisionEn,
    },
    {
      path: 'notes/block-examples.md',
      titre: 'Block examples',
      extra: 'tags: [documentation]\n',
      corps: examplesEn,
    },
    {
      path: 'notes/working-method.md',
      titre: 'Working method',
      extra: 'tags: [documentation]\n',
      corps: methodEn,
    },
  ],
}

/**
 * Files written into a brand-new vault.
 *
 * Templates and a few guide notes — **no fake projects or actions**. Seeding
 * invented data into someone's vault would corrupt the very indicators the
 * application exists to make trustworthy.
 */
export function seedFiles(now = new Date(), locale: Locale = 'fr'): SeedFile[] {
  const d = today(now)
  /**
   * Everything seeded is a `note`, and that is a rule.
   *
   * Seeding an example decision or project would add one to the matching
   * counter — and corrupt the very indicators this application exists to make
   * trustworthy. The examples **show** the other types; they do not
   * manufacture any.
   */
  const front = (title: string, extra = '') =>
    `---\ntype: note\ntitre: ${title}\n${extra}cree: ${d}\nmodifie: ${d}\n---\n`

  return SEEDS[locale].map((f) => ({
    path: f.path,
    content: front(f.titre, f.extra) + f.corps,
  }))
}

/**
 * What an existing vault lacks of the method: its note and the minutes
 * template — the two seeds that carry it.
 *
 * A vault adopted as it stands gets nothing seeded (seeding over someone's
 * notes would be presumptuous), so this is offered on request. Nothing is
 * overwritten: a file already there is skipped, and so is the template when
 * the vault already has its own for meetings — two would be offered side by
 * side at every meeting created.
 */
export function missingMethodFiles(
  entities: { id: string; pourType?: unknown }[],
  now = new Date(),
  locale: Locale = 'fr',
): SeedFile[] {
  const ids = new Set(entities.map((e) => e.id))
  const hasMeetingTemplate = entities.some(
    (e) => e.id.startsWith('_modeles/') && e.pourType === 'reunion',
  )
  return seedFiles(now, locale).filter((f) => {
    if (ids.has(f.path)) return false
    if (f.path.startsWith('_modeles/')) {
      return f.content.includes('pourType: reunion') && !hasMeetingTemplate
    }
    return (
      f.path === 'notes/methode-de-travail.md' || f.path === 'notes/working-method.md'
    )
  })
}
