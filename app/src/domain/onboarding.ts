/**
 * First run: what to do when no vault has been chosen yet.
 *
 * An empty configuration is a normal starting state, not a failure — it must
 * never be shown as an error. The user is offered two paths: open an existing
 * Obsidian vault, or create one here.
 */
import examples from '../seed/examples.md?raw'
import templateChecklist from '../seed/template-checklist.md?raw'
import templateMeeting from '../seed/template-meeting.md?raw'

export type VaultShape = 'empty' | 'obsidian' | 'markdown'

/**
 * Tells what a chosen folder already holds.
 *
 * `obsidian` matters because it is the headline case: opening a vault someone
 * has been keeping for years, without touching anything in it.
 */
export function shapeOf(entries: string[]): VaultShape {
  if (entries.some((e) => e.startsWith('.obsidian/') || e === '.obsidian')) return 'obsidian'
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
 * Files written into a brand-new vault.
 *
 * Templates and one example note — **no fake projects or actions**. Seeding
 * invented data into someone's vault would corrupt the very indicators the
 * application exists to make trustworthy.
 */
export function seedFiles(now = new Date()): SeedFile[] {
  const d = today(now)
  const front = (title: string, extra = '') =>
    `---\ntype: note\ntitre: ${title}\n${extra}cree: ${d}\nmodifie: ${d}\n---\n`

  return [
    {
      path: '_modeles/compte-rendu.md',
      content: front('Compte rendu de réunion', 'pourType: reunion\n') + templateMeeting,
    },
    {
      path: '_modeles/checklist.md',
      content: front('Checklist', 'bloc: true\n') + templateChecklist,
    },
    {
      path: 'notes/exemples-de-blocs.md',
      content: front('Exemples de blocs', 'tags: [documentation]\n') + examples,
    },
  ]
}
