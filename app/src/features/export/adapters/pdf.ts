/**
 * The PDF, through the system's print dialog.
 *
 * No library and no external binary: the webview already knows how to print,
 * and macOS's dialog offers « Save as PDF ». That is one less dependency than
 * a PDF generator, and the result is better — the system's own text layout,
 * real font embedding, selectable text.
 *
 * The document is printed from a **hidden iframe** carrying its own stylesheet
 * (`domain/print.ts`), never from the live page: printing the application
 * would carry its theme, its accent and its sidebar onto paper, where none of
 * them mean anything.
 */
import type { DocumentExport } from '../domain/document'
import { versHtml } from '../domain/print'

/**
 * Opens the print dialog on the document.
 *
 * Resolves once printing has been dispatched — **not** once a file exists:
 * the dialog is the system's, and whether the user saved or cancelled is not
 * something the webview is told. Claiming otherwise would be a lie in the
 * interface.
 */
export function imprimer(doc: DocumentExport, base?: string): Promise<void> {
  return new Promise((resolve, rejeter) => {
    const cadre = document.createElement('iframe')
    cadre.setAttribute('aria-hidden', 'true')
    // Hors écran plutôt que `display: none` : un cadre masqué ne met pas ses
    // polices en page, et le document sortirait sans sa typographie.
    cadre.style.cssText =
      'position:fixed;right:0;bottom:0;width:21cm;height:29.7cm;border:0;opacity:0;pointer-events:none'
    document.body.appendChild(cadre)

    const nettoyer = () => {
      // Après le dialogue : le retirer trop tôt annule l'impression.
      setTimeout(() => cadre.remove(), 1000)
    }

    cadre.onload = () => {
      try {
        const vue = cadre.contentWindow
        if (!vue) throw new Error('iframe sans fenêtre')
        vue.focus()
        vue.print()
        nettoyer()
        resolve()
      } catch (e) {
        nettoyer()
        rejeter(e instanceof Error ? e : new Error(String(e)))
      }
    }

    const html = versHtml(doc, base)
    cadre.srcdoc = html
  })
}
