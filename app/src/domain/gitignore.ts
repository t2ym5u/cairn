/**
 * Upkeep of the vault's `.gitignore`.
 *
 * The vault is tracked in Git (ADR-0001) and audio recordings are written into
 * it. An hour of meeting weighs tens of megabytes, and Git keeps history: once
 * committed, that is irreversible short of rewriting history.
 *
 * So missing rules are added, and nothing already there is ever removed.
 */

/** Rules the application insists on seeing present. */
export const REGLES = ['_audio/', '.DS_Store']

const EN_TETE = '# Ajouté par personal-hub'

/**
 * Returns the topped-up content, or `null` when nothing is missing.
 *
 * Returning `null` rather than identical content avoids a pointless write — and
 * therefore a stray commit in the vault.
 */
export function completer(content: string, regles = REGLES): string | null {
  const rows = content.split(/\r?\n/).map((l) => l.trim())
  const manquantes = regles.filter((r) => !rows.includes(r))
  if (!manquantes.length) return null

  const base = content.replace(/\s*$/, '')
  const block = [EN_TETE, ...manquantes].join('\n')
  return base ? `${base}\n\n${block}\n` : `${block}\n`
}
