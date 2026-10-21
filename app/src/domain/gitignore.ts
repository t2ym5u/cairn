/**
 * Entretien du `.gitignore` du coffre.
 *
 * Le coffre est versionné en Git (ADR-0001) et les enregistrements audio y sont
 * écrits. Une heure de réunion pèse des dizaines de méga-octets, et Git garde
 * l'historique : une fois commité, c'est irréversible sans réécrire l'historique.
 *
 * On ajoute donc les règles manquantes, sans jamais retirer ce qui s'y trouve.
 */

/** Règles que l'application tient à voir présentes. */
export const REGLES = ['_audio/', '.DS_Store']

const EN_TETE = '# Ajouté par personal-hub'

/**
 * Rend le contenu complété, ou `null` si rien ne manque.
 *
 * Renvoyer `null` plutôt qu'un content identique évite une écriture inutile —
 * donc un commit parasite dans le coffre.
 */
export function completer(content: string, regles = REGLES): string | null {
  const lignes = content.split(/\r?\n/).map((l) => l.trim())
  const manquantes = regles.filter((r) => !lignes.includes(r))
  if (!manquantes.length) return null

  const base = content.replace(/\s*$/, '')
  const bloc = [EN_TETE, ...manquantes].join('\n')
  return base ? `${base}\n\n${bloc}\n` : `${bloc}\n`
}
