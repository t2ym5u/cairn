/** Blocs insérables depuis le menu « / ». */
export interface Insertion {
  key: string
  label: string
  /** Mots-clés complémentaires pour le filtrage. */
  alias: string[]
  /** Construit le bloc à insérer. */
  block:
    | { genre: 'modele'; markdown: string }
    | { genre: 'titre'; level: number }
    | { genre: 'liste'; ordonnee: boolean }
    | { genre: 'taches' }
    | { genre: 'citation' }
    | { genre: 'separateur' }
    | { genre: 'code'; langage: string; meta: string }
}

export const INSERTIONS: Insertion[] = [
  { key: 'h1', label: 'Titre 1', alias: ['titre', 'heading'], block: { genre: 'titre', level: 1 } },
  { key: 'h2', label: 'Titre 2', alias: ['titre', 'heading'], block: { genre: 'titre', level: 2 } },
  { key: 'h3', label: 'Titre 3', alias: ['titre', 'heading'], block: { genre: 'titre', level: 3 } },
  { key: 'liste', label: 'Liste à puces', alias: ['puces', 'bullet'], block: { genre: 'liste', ordonnee: false } },
  { key: 'numerotee', label: 'Liste numérotée', alias: ['ordonnee', 'ordered'], block: { genre: 'liste', ordonnee: true } },
  { key: 'taches', label: 'Cases à cocher', alias: ['todo', 'taches', 'checklist'], block: { genre: 'taches' } },
  { key: 'citation', label: 'Citation', alias: ['quote'], block: { genre: 'citation' } },
  { key: 'separateur', label: 'Séparateur', alias: ['trait', 'hr'], block: { genre: 'separateur' } },
  { key: 'hub', label: 'Bloc de requête', alias: ['hub', 'requete', 'tableau', 'dashboard'], block: { genre: 'code', langage: 'hub', meta: '' } },
  { key: 'ts', label: 'Cellule TypeScript', alias: ['code', 'ts', 'executable'], block: { genre: 'code', langage: 'ts', meta: 'run' } },
  { key: 'js', label: 'Cellule JavaScript', alias: ['code', 'js', 'executable'], block: { genre: 'code', langage: 'js', meta: 'run' } },
  { key: 'mermaid', label: 'Diagramme', alias: ['mermaid', 'schema', 'graphe', 'diagramme'], block: { genre: 'code', langage: 'mermaid', meta: '' } },
  { key: 'bloc-code', label: 'Bloc de code', alias: ['code', 'snippet'], block: { genre: 'code', langage: '', meta: '' } },
]

/** Transforme les modèles marqués `bloc: true` en entrées du menu. */
export const insertionsDeModeles = (
  templates: { id: string; name: string; content: string }[],
): Insertion[] =>
  templates.map((m) => ({
    key: `modele:${m.id}`,
    label: m.name,
    alias: ['modele', 'gabarit', 'template'],
    block: { genre: 'modele', markdown: m.content },
  }))

/** Filtre sans accent ni casse, sur le libellé et les alias. */
export function filter(filtre: string, sup: Insertion[] = []): Insertion[] {
  const toutes = [...INSERTIONS, ...sup]
  const q = filtre
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()
  if (!q) return toutes
  const normalise = (s: string) =>
    s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  return toutes.filter(
    (i) => normalise(i.label).includes(q) || i.alias.some((a) => normalise(a).includes(q)),
  )
}
