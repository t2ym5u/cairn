/**
 * The printed page — a design of its own, not a screenshot of the screen.
 *
 * Printing the application's stylesheet would carry its dark theme, its
 * accent colour and its hover states onto paper, where none of them mean
 * anything. So the document gets **its own typography**: serif body, generous
 * margins, a real hierarchy, and black ink.
 *
 * Built as an HTML string rather than by hiding parts of the live page. A
 * `@media print` block over the application would have to fight every rule
 * already there, and would break the day a panel moves. A standalone document
 * is both simpler and exactly what is wanted — a printed note has no sidebar.
 */
import { render } from '../../../domain/render'
import type { ExportDocument } from './document'

/**
 * The stylesheet.
 *
 * Centimetres and points, not pixels: a page is a physical object, and
 * `@page` margins are what the printer honours. `widows`/`orphans` stop a
 * heading being left alone at the foot of a page — the single most visible
 * mark of a document nobody styled.
 */
const STYLE = `
@page { size: A4; margin: 2.2cm 2cm; }

:root { color-scheme: light; }

body {
  margin: 0;
  color: #111;
  background: #fff;
  font-family: "Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif;
  font-size: 11.5pt;
  line-height: 1.55;
  orphans: 3;
  widows: 3;
}

.couverture { margin-bottom: 1.6cm; border-bottom: 1px solid #ccc; padding-bottom: .8cm; }
.couverture h1 { margin: 0; font-size: 22pt; line-height: 1.2; letter-spacing: -0.01em; }
.couverture p { margin: .35cm 0 0; color: #666; font-size: 9.5pt; }

.summary { margin-bottom: 1.4cm; }
.summary h2 { margin: 0 0 .3cm; font-size: 9pt; letter-spacing: .08em;
  text-transform: uppercase; color: #666; font-weight: 600; }
.summary ol { margin: 0; padding-left: 1.1em; color: #333; font-size: 10pt; }
.summary li { margin: .08cm 0; }

section { break-inside: auto; }
section + section { margin-top: .9cm; }

h1.note, h2.note {
  break-after: avoid;
  margin: 0 0 .25cm;
  line-height: 1.25;
  letter-spacing: -0.01em;
}
h1.note { font-size: 16pt; }
h2.note { font-size: 13pt; }
h1.groupe {
  break-before: page;
  margin: 0 0 .6cm;
  font-size: 10pt;
  letter-spacing: .1em;
  text-transform: uppercase;
  color: #666;
  font-weight: 600;
}
section:first-of-type h1.groupe { break-before: auto; }

.corps h1, .corps h2, .corps h3 { break-after: avoid; margin: .55cm 0 .2cm; font-size: 11.5pt; }
.corps p { margin: 0 0 .25cm; }
.corps ul, .corps ol { margin: 0 0 .25cm; padding-left: 1.2em; }
.corps li { margin: .05cm 0; }
.corps blockquote {
  margin: .3cm 0; padding-left: .5cm;
  border-left: 2pt solid #ddd; color: #444;
}
.corps code {
  font-family: "SF Mono", Menlo, Consolas, monospace;
  font-size: 9.5pt; background: #f4f4f4; padding: 0 .15em;
}
.corps pre {
  break-inside: avoid;
  background: #f7f7f7; padding: .3cm; font-size: 9pt;
  overflow-wrap: anywhere; white-space: pre-wrap;
}
.corps pre code { background: none; padding: 0; }
.corps table { width: 100%; border-collapse: collapse; margin: .3cm 0; font-size: 10pt; }
.corps th, .corps td { border-bottom: .5pt solid #ddd; padding: .12cm .2cm; text-align: left; }
.corps img { max-width: 100%; }
/* A wikilink is not clickable on paper: it stays readable, without the blue. */
.corps a { color: inherit; text-decoration: none; }
.corps .wikilink { border-bottom: .5pt dotted #999; }
`

/** Renamed off `escape`, the deprecated global it was shadowing. */
const escapeHtml = (s: string): string =>
  s.replace(
    /[&<>"]/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? c,
  )

/**
 * The whole document, as one HTML string.
 *
 * `base` resolves the attachments: an image referenced relatively is
 * unreachable from a printed page without it, and a missing image in a
 * document one has handed over is not a thing one can take back.
 */
export function toHtml(doc: ExportDocument, base?: string): string {
  const entryList = doc.sections.filter((s) => s.id)
  const summary =
    entryList.length >= 2
      ? `<nav class="summary"><h2>Sommaire</h2><ol>${entryList
          .map((s) => `<li>${escapeHtml(s.titre)}</li>`)
          .join('')}</ol></nav>`
      : ''

  const corps = doc.sections
    .map((s) => {
      if (!s.id)
        return `<section><h1 class="groupe">${escapeHtml(s.titre)}</h1></section>`
      const titre = `<h${s.level} class="note">${escapeHtml(s.titre)}</h${s.level}>`
      const rendered = s.corps.trim()
        ? `<div class="corps">${render(s.corps, base)}</div>`
        : ''
      return `<section>${titre}${rendered}</section>`
    })
    .join('\n')

  return `<!doctype html>
<html lang="fr"><head><meta charset="utf-8">
<title>${escapeHtml(doc.titre)}</title>
<style>${STYLE}</style>
</head><body>
<header class="couverture">
  <h1>${escapeHtml(doc.titre)}</h1>
  <p>${escapeHtml(doc.provenance)}</p>
</header>
${summary}
${corps}
</body></html>`
}
