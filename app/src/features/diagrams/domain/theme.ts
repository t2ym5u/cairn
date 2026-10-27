/**
 * The colours a Mermaid diagram is drawn with.
 *
 * Mermaid's `base` theme does not write the colours it is handed straight into
 * the SVG: it *derives* others from them — a node's border from its
 * background, a label's halo from the surface — and to derive them it has to
 * parse them. Handed a `var(--th-actif)`, it refuses the whole diagram with
 * « Unsupported color format ». So the tokens are resolved to real colours
 * here, before Mermaid ever sees them.
 *
 * Pure, and reading through a function, so the rule can be tested without a
 * document: the hazard is a token that resolves to an empty string or to
 * another `var(…)`, and that is exactly what a test should pin down.
 */

/** Mermaid variable → theme token it takes its colour from. */
export const TOKEN_OF: Record<string, string> = {
  background: '--th-surface',
  primaryColor: '--th-survol',
  primaryTextColor: '--th-texte',
  primaryBorderColor: '--th-forte',
  secondaryColor: '--th-actif',
  tertiaryColor: '--th-fond',
  lineColor: '--th-doux',
  textColor: '--th-texte',
  mainBkg: '--th-survol',
  nodeBorder: '--th-forte',
  clusterBkg: '--th-fond',
  clusterBorder: '--th-bordure',
  titleColor: '--th-texte',
  edgeLabelBackground: '--th-surface',
}

/**
 * Last resort, should a token resolve to nothing.
 *
 * A readable grey pair rather than no diagram at all: a missing token is a
 * styling flaw, and a styling flaw must not cost the reader the content.
 */
export const FALLBACK: Record<string, string> = {
  background: '#ffffff',
  primaryColor: '#f1f1f1',
  primaryTextColor: '#1a1a1a',
  primaryBorderColor: '#9a9a9a',
  secondaryColor: '#e4e4e4',
  tertiaryColor: '#fafafa',
  lineColor: '#6b6b6b',
  textColor: '#1a1a1a',
  mainBkg: '#f1f1f1',
  nodeBorder: '#9a9a9a',
  clusterBkg: '#fafafa',
  clusterBorder: '#d4d4d4',
  titleColor: '#1a1a1a',
  edgeLabelBackground: '#ffffff',
}

/** True when a value is something Mermaid can parse as a colour. */
const usable = (value: string): boolean => value.trim() !== '' && !value.includes('var(')

/**
 * Resolves every Mermaid colour variable through `read`.
 *
 * `read` is the only thing that touches the document, which is what keeps this
 * testable — and what makes the invariant checkable: **no value returned here
 * may be empty or contain `var(`**.
 */
export function themeVariables(read: (token: string) => string): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [name, token] of Object.entries(TOKEN_OF)) {
    const brut = read(token) ?? ''
    out[name] = usable(brut) ? brut.trim() : FALLBACK[name]
  }
  return out
}
