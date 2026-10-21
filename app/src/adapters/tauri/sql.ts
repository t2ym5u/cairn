/**
 * Construction du SQL à partir d'un `Critere`.
 *
 * `Critere` est écrit par l'utilisateur dans ses notes (ADR-0006) : **aucune
 * valeur issue du critère ne doit être concaténée dans le SQL**. Les noms de
 * champs passent par une table de correspondance fermée, les valeurs par des
 * paramètres liés.
 */
import { MARQUE_DEBUT, MARQUE_FIN } from '../../domain/recherche'
import type { Agregat, Champ, Critere, CritereAgrege, Tri } from '../../ports'

/** Correspondance fermée champ → colonne. Tout champ inconnu est rejeté. */
const COLONNE: Record<Champ, string> = {
  type: 'e.type',
  titre: 'e.titre',
  statut: 'e.statut',
  projet: 'e.projet',
  origine: 'e.origine',
  contexte: 'e.contexte',
  debut: 'e.debut',
  echeance: 'e.echeance',
  date: 'e.date',
  cree: 'e.cree',
  modifie: 'e.modifie',
}

const colonne = (c: Champ): string => {
  const col = COLONNE[c]
  if (!col) throw new Error(`Champ inconnu dans le critère : ${String(c)}`)
  return col
}

/** Un terme mis entre guillemets, ce qui neutralise la syntaxe FTS5. */
const citer = (t: string) => `"${t.replace(/"/g, '""')}"`

/**
 * Traduit une saisie en requête FTS5.
 *
 * Petite grammaire, volontairement proche de ce qu'on tape sans y penser :
 *
 * - `mot` — terme, recherché par préfixe ; plusieurs mots sont combinés en ET ;
 * - `"une phrase"` — expression exacte, sans préfixe ;
 * - `-mot` — exclusion.
 *
 * **Tout est cité avant d'atteindre SQLite** : `OR`, `NEAR`, `*` ou `:` saisis
 * par l'utilisateur sont du texte, jamais des opérateurs.
 */
export function versFts(texte: string): string {
  const positifs: string[] = []
  const negatifs: string[] = []

  // Phrases entre guillemets d'abord, puis les mots restants.
  const jetons = texte.match(/-?"[^"]*"|\S+/g) ?? []
  for (const jeton of jetons) {
    const exclu = jeton.startsWith('-')
    const nu = exclu ? jeton.slice(1) : jeton
    if (!nu) continue

    if (nu.startsWith('"')) {
      const phrase = nu.replace(/^"|"$/g, '').trim()
      if (phrase) (exclu ? negatifs : positifs).push(citer(phrase))
    } else {
      // Le préfixe ne s'applique qu'aux termes positifs : exclure un préfixe
      // écarterait bien plus que ce que l'utilisateur vise.
      ;(exclu ? negatifs : positifs).push(exclu ? citer(nu) : `${citer(nu)}*`)
    }
  }

  if (!positifs.length) {
    // FTS5 n'accepte pas une requête purement négative ; sans terme positif,
    // les exclusions n'ont rien à retrancher.
    return negatifs.length ? '' : ''
  }
  const requete = positifs.join(' AND ')
  return negatifs.length ? `${requete} NOT (${negatifs.join(' OR ')})` : requete
}

export interface Fragment {
  sql: string
  params: unknown[]
}

/** Construit la clause WHERE commune aux recherches et aux agrégations. */
function filtres(c: Critere, params: unknown[]): string[] {
  const clauses: string[] = []
  const lier = (v: unknown): string => {
    params.push(v)
    return `$${params.length}`
  }

  if (c.types?.length) {
    clauses.push(`e.type IN (${c.types.map(lier).join(', ')})`)
  }
  if (c.project) clauses.push(`e.projet = ${lier(c.project)}`)
  if (c.context) clauses.push(`e.contexte = ${lier(c.context)}`)
  if (c.statuts?.length) {
    clauses.push(`e.statut IN (${c.statuts.map(lier).join(', ')})`)
  }
  for (const tag of c.tags ?? []) {
    // `tags` est stocké en JSON ; EXISTS sur json_each évite un LIKE approximatif.
    clauses.push(
      `EXISTS (SELECT 1 FROM json_each(e.tags) WHERE json_each.value = ${lier(tag)})`,
    )
  }
  if (c.depuis) clauses.push(`${colonne(c.depuis.champ)} >= ${lier(c.depuis.valeur)}`)
  if (c.jusqu) clauses.push(`${colonne(c.jusqu.champ)} <= ${lier(c.jusqu.valeur)}`)
  return clauses
}

const ordre = (tris: Tri[] | undefined, defaut: string): string => {
  if (!tris?.length) return defaut
  return tris
    .map((t) => `${colonne(t.champ)} ${t.sens === 'asc' ? 'ASC' : 'DESC'}`)
    .join(', ')
}

/** Recherche : jointure FTS5 seulement si du texte est demandé. */
export function requeteRecherche(c: Critere): Fragment {
  const params: unknown[] = []
  const clauses = filtres(c, params)

  let source = 'entites e'
  // bm25 : plus bas est meilleur. On le nie pour respecter la convention
  // « score plus haut = plus pertinent » du port.
  let score = '1.0'

  // `snippet` rend l'extrait avec les correspondances balisées : c'est ce qui
  // permet de montrer *pourquoi* une note ressort.
  let extrait = "''"

  const fts = c.texte?.trim() ? versFts(c.texte) : ''
  if (fts) {
    params.push(fts)
    source = `entites_fts f JOIN entites e ON e.id = f.id`
    clauses.push(`entites_fts MATCH $${params.length}`)
    score = '-bm25(entites_fts)'
    // Colonne 2 = content (0 = id, 1 = title).
    extrait = `snippet(entites_fts, 2, '${MARQUE_DEBUT}', '${MARQUE_FIN}', '…', 14)`
  }

  params.push(Math.min(c.limite ?? 100, 1000))
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : ''
  const tri = ordre(c.trier, fts ? 'score DESC' : 'e.modifie DESC')

  return {
    sql: `SELECT e.donnees AS donnees, ${score} AS score, ${extrait} AS extrait
          FROM ${source} ${where}
          ORDER BY ${tri}
          LIMIT $${params.length}`,
    params,
  }
}

const EXPRESSION: Record<Agregat, (col: string) => string> = {
  compte: () => 'COUNT(*)',
  somme: (col) => `COALESCE(SUM(CAST(${col} AS REAL)), 0)`,
  moyenne: (col) => `AVG(CAST(${col} AS REAL))`,
  min: (col) => `MIN(CAST(${col} AS REAL))`,
  max: (col) => `MAX(CAST(${col} AS REAL))`,
}

/** Agrégation calculée en SQL : une page custom ne charge jamais tout le coffre. */
export function requeteAgregation(c: CritereAgrege): Fragment {
  const params: unknown[] = []
  const clauses = filtres(c, params)
  const agregat = c.agregat ?? 'compte'

  if (agregat !== 'compte' && !c.sur) {
    throw new Error(`L'agrégat « ${agregat} » exige un champ « sur ».`)
  }

  let source = 'entites e'
  if (c.texte?.trim()) {
    params.push(versFts(c.texte))
    source = `entites_fts f JOIN entites e ON e.id = f.id`
    clauses.push(`entites_fts MATCH $${params.length}`)
  }

  const cle = colonne(c.grouperPar)
  const valeur = EXPRESSION[agregat](c.sur ? colonne(c.sur) : '1')
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : ''

  params.push(Math.min(c.limite ?? 100, 1000))
  return {
    sql: `SELECT ${cle} AS cle, ${valeur} AS valeur
          FROM ${source} ${where}
          GROUP BY ${cle}
          ORDER BY valeur DESC
          LIMIT $${params.length}`,
    params,
  }
}
