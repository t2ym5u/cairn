/** Blocs insérables depuis le menu « / ». */
export interface Insertion {
  cle: string
  libelle: string
  /** Mots-clés complémentaires pour le filtrage. */
  alias: string[]
  /** Construit le bloc à insérer. */
  bloc:
    | { genre: 'modele'; markdown: string }
    | { genre: 'titre'; niveau: number }
    | { genre: 'liste'; ordonnee: boolean }
    | { genre: 'taches' }
    | { genre: 'citation' }
    | { genre: 'separateur' }
    | { genre: 'code'; langage: string; meta: string }
}

export const INSERTIONS: Insertion[] = [
  { cle: 'h1', libelle: 'Titre 1', alias: ['titre', 'heading'], bloc: { genre: 'titre', niveau: 1 } },
  { cle: 'h2', libelle: 'Titre 2', alias: ['titre', 'heading'], bloc: { genre: 'titre', niveau: 2 } },
  { cle: 'h3', libelle: 'Titre 3', alias: ['titre', 'heading'], bloc: { genre: 'titre', niveau: 3 } },
  { cle: 'liste', libelle: 'Liste à puces', alias: ['puces', 'bullet'], bloc: { genre: 'liste', ordonnee: false } },
  { cle: 'numerotee', libelle: 'Liste numérotée', alias: ['ordonnee', 'ordered'], bloc: { genre: 'liste', ordonnee: true } },
  { cle: 'taches', libelle: 'Cases à cocher', alias: ['todo', 'taches', 'checklist'], bloc: { genre: 'taches' } },
  { cle: 'citation', libelle: 'Citation', alias: ['quote'], bloc: { genre: 'citation' } },
  { cle: 'separateur', libelle: 'Séparateur', alias: ['trait', 'hr'], bloc: { genre: 'separateur' } },
  { cle: 'hub', libelle: 'Bloc de requête', alias: ['hub', 'requete', 'tableau', 'dashboard'], bloc: { genre: 'code', langage: 'hub', meta: '' } },
  { cle: 'ts', libelle: 'Cellule TypeScript', alias: ['code', 'ts', 'executable'], bloc: { genre: 'code', langage: 'ts', meta: 'run' } },
  { cle: 'js', libelle: 'Cellule JavaScript', alias: ['code', 'js', 'executable'], bloc: { genre: 'code', langage: 'js', meta: 'run' } },
  { cle: 'mermaid', libelle: 'Diagramme', alias: ['mermaid', 'schema', 'graphe', 'diagramme'], bloc: { genre: 'code', langage: 'mermaid', meta: '' } },
  { cle: 'bloc-code', libelle: 'Bloc de code', alias: ['code', 'snippet'], bloc: { genre: 'code', langage: '', meta: '' } },
]

/** Transforme les modèles marqués `bloc: true` en entrées du menu. */
export const insertionsDeModeles = (
  modeles: { id: string; nom: string; content: string }[],
): Insertion[] =>
  modeles.map((m) => ({
    cle: `modele:${m.id}`,
    libelle: m.nom,
    alias: ['modele', 'gabarit', 'template'],
    bloc: { genre: 'modele', markdown: m.content },
  }))

/** Filtre sans accent ni casse, sur le libellé et les alias. */
export function filtrer(filtre: string, sup: Insertion[] = []): Insertion[] {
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
    (i) => normalise(i.libelle).includes(q) || i.alias.some((a) => normalise(a).includes(q)),
  )
}
