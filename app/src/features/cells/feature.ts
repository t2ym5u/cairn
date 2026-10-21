import type { Fonctionnalite } from '../types'
import fr from './i18n/fr'
import en from './i18n/en'

export const cells: Fonctionnalite = {
  id: 'cells',
  label: 'Cellules de code',
  description:
    'Exécute les blocs ```ts run et ```js run par Deno, permissions refusées ' +
    'par défaut, et réécrit la sortie dans la note.',
  reglage: 'cells',
  permissions: ['shell:allow-execute'],
  // Contributed inside the Markdown renderer, block by block.
  messages: { fr, en },
}
