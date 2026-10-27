/** Blocks insertable from the « / » menu. */
export interface Insertion {
  key: string
  label: string
  /** Extra keywords used for filtering. */
  alias: string[]
  /** Describes the block to insert. */
  block: /** Raw Markdown, parsed on insertion: templates, callouts, tables. */
    | { genre: 'markdown'; markdown: string }
    | { genre: 'titre'; level: number }
    | { genre: 'liste'; ordonnee: boolean }
    | { genre: 'taches' }
    | { genre: 'citation' }
    | { genre: 'separator' }
    | { genre: 'code'; langage: string; meta: string }
}

export const INSERTIONS: Insertion[] = [
  {
    key: 'h1',
    label: 'Titre 1',
    alias: ['titre', 'heading'],
    block: { genre: 'titre', level: 1 },
  },
  {
    key: 'h2',
    label: 'Titre 2',
    alias: ['titre', 'heading'],
    block: { genre: 'titre', level: 2 },
  },
  {
    key: 'h3',
    label: 'Titre 3',
    alias: ['titre', 'heading'],
    block: { genre: 'titre', level: 3 },
  },
  {
    key: 'liste',
    label: 'Liste à puces',
    alias: ['puces', 'bullet'],
    block: { genre: 'liste', ordonnee: false },
  },
  {
    key: 'numerotee',
    label: 'Liste numérotée',
    alias: ['ordonnee', 'ordered'],
    block: { genre: 'liste', ordonnee: true },
  },
  {
    key: 'taches',
    label: 'Cases à cocher',
    alias: ['todo', 'taches', 'checklist'],
    block: { genre: 'taches' },
  },
  { key: 'citation', label: 'Citation', alias: ['quote'], block: { genre: 'citation' } },
  {
    key: 'separator',
    label: 'Séparateur',
    alias: ['trait', 'hr'],
    block: { genre: 'separator' },
  },
  {
    key: 'hub',
    label: 'Block de requête',
    alias: ['hub', 'requete', 'tableau', 'dashboard'],
    block: { genre: 'code', langage: 'hub', meta: '' },
  },
  {
    key: 'ts',
    label: 'Cell TypeScript',
    alias: ['code', 'ts', 'executable'],
    block: { genre: 'code', langage: 'ts', meta: 'run' },
  },
  {
    key: 'js',
    label: 'Cell JavaScript',
    alias: ['code', 'js', 'executable'],
    block: { genre: 'code', langage: 'js', meta: 'run' },
  },
  {
    key: 'mermaid',
    label: 'Diagramme',
    alias: ['mermaid', 'schema', 'graphe', 'diagramme'],
    block: { genre: 'code', langage: 'mermaid', meta: '' },
  },
  {
    key: 'bloc-code',
    label: 'Block de code',
    alias: ['code', 'snippet'],
    block: { genre: 'code', langage: '', meta: '' },
  },

  /*
   * Callouts and table: Markdown, not nodes of our own.
   *
   * A callout is a quote whose first line carries `[!type]` — Obsidian's
   * convention. Obsidian therefore renders them natively, and a vault opened
   * elsewhere reads an ordinary quote rather than a broken block. It is
   * ADR-0001's constraint that dictates the shape, not the other way round.
   */
  {
    key: 'note',
    label: 'Encadré — note',
    alias: ['callout', 'encadre', 'info'],
    block: { genre: 'markdown', markdown: '> [!note]\n> \n' },
  },
  {
    key: 'astuce',
    label: 'Encadré — astuce',
    alias: ['callout', 'encadre', 'tip', 'conseil'],
    block: { genre: 'markdown', markdown: '> [!tip]\n> \n' },
  },
  {
    key: 'attention',
    label: 'Encadré — attention',
    alias: ['callout', 'encadre', 'warning'],
    block: { genre: 'markdown', markdown: '> [!warning]\n> \n' },
  },
  {
    key: 'danger',
    label: 'Encadré — danger',
    alias: ['callout', 'encadre', 'danger', 'erreur'],
    block: { genre: 'markdown', markdown: '> [!danger]\n> \n' },
  },
  {
    key: 'tableau',
    label: 'Board',
    alias: ['table', 'grille'],
    block: { genre: 'markdown', markdown: '| | |\n|---|---|\n| | |\n' },
  },
]

/** Turns templates marked `bloc: true` into menu entries. */
export const templateInsertions = (
  templates: { id: string; name: string; content: string }[],
): Insertion[] =>
  templates.map((m) => ({
    key: `modele:${m.id}`,
    label: m.name,
    alias: ['modele', 'gabarit', 'template'],
    block: { genre: 'markdown', markdown: m.content },
  }))

/** Filters without regard to accent or case, over label and aliases. */
export function filter(filtre: string, sup: Insertion[] = []): Insertion[] {
  const all = [...INSERTIONS, ...sup]
  const q = filtre.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()
  if (!q) return all
  const normalise = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  return all.filter(
    (i) =>
      normalise(i.label).includes(q) || i.alias.some((a) => normalise(a).includes(q)),
  )
}
