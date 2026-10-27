/**
 * Keeps a callout marker from being escaped — a patch, like `fence-meta.ts`.
 *
 * `> [!attention]` round-tripped through Milkdown comes back as
 * `> \[!attention]`: remark escapes a leading `[` because it could open a link
 * reference. The quote survives, the marker does not — and a marker that is
 * escaped is no longer a callout, in Cairn or in Obsidian.
 *
 * Done on the serialised string rather than in the syntax tree, deliberately.
 * The alternative, an atomic node like `wikilink`, would make the marker
 * uneditable: changing `attention` to `danger` is exactly the sort of edit one
 * makes, and it has to stay plain text.
 *
 * The pattern only touches a line that **already is** a quote line — an
 * unescaped `>` followed by `\[!`. It therefore cannot turn a paragraph into a
 * quote, which is the one mistake that would change what the note says.
 */
const MARQUEUR_ECHAPPE = /^(\s{0,3}>[ \t]*)\\(\[![a-zA-Z][\w-]*\])/gm

/** A line whose quote marker is itself escaped: `\> \[!attention]`. */
const CITATION_ECHAPPEE = /^\s{0,3}\\>/
const MARQUEUR_SUR_LIGNE = /^\s{0,3}\\>[ \t]*\\?\[![a-zA-Z][\w-]*\]/

/**
 * Repairs a callout whose quote marker was escaped too.
 *
 * This happens when the lines never were a blockquote — typed as plain text,
 * then written out as `\> \[!attention]`. Unescaping a `>` normally would be
 * wrong: it turns a paragraph into a quote, changing what the note says.
 *
 * Here it is not a guess. The repair runs on a run of consecutive `\>` lines
 * **only when its first line carries a callout marker** — a shape nobody
 * writes on purpose, and which Milkdown is the only thing that produces. The
 * alternative is leaving the user with a callout they cannot fix from the
 * editor that broke it.
 */
function reparerCitationsEchappees(markdown: string): string {
  const lignes = markdown.split('\n')
  let i = 0
  while (i < lignes.length) {
    if (!CITATION_ECHAPPEE.test(lignes[i])) {
      i++
      continue
    }
    // Le bloc integer d'abord, puis la décision : le marqueur doit être sur sa
    // **première** ligne. Un marqueur apparu plus bas est du texte ordinaire
    // dans une citation littérale, et le réveiller changerait la note.
    let fin = i
    while (fin < lignes.length && CITATION_ECHAPPEE.test(lignes[fin])) fin++
    if (MARQUEUR_SUR_LIGNE.test(lignes[i])) {
      for (let k = i; k < fin; k++) {
        lignes[k] = lignes[k].replace(/^(\s{0,3})\\>/, '$1>')
      }
    }
    i = fin
  }
  return lignes.join('\n')
}

export const preserverEncadres = (markdown: string): string =>
  reparerCitationsEchappees(markdown).replace(MARQUEUR_ECHAPPE, '$1$2')
