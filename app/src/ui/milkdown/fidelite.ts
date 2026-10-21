/**
 * Ce que Milkdown doit recevoir pour que l'aller-retour soit fidèle.
 *
 * Un éditeur WYSIWYG réécrit le fichier Markdown à chaque enregistrement : tout
 * ce qu'il ne modélise pas est détruit. Deux de nos constructions n'y
 * survivaient pas, et `milkdown.test.ts` l'a établi avant qu'on écrive la
 * moindre ligne d'interface :
 *
 * - ` ```ts run ` devenait ` ```ts `  → voir `cloture-meta.ts` (rustine) ;
 * - `[[lien]]` devenait `\[\[lien]]` → voir `wikilink.ts` (fonctionnalité).
 *
 * Les deux sont séparés à dessein : la rustine disparaîtra si Milkdown porte
 * `meta` en amont, le wikilink est là pour durer.
 *
 * **Ne rien modifier ici sans relancer `milkdown.test.ts`** — en particulier le
 * cas de stabilité, qui garantit qu'ouvrir et enregistrer une note sans la
 * toucher ne salit pas l'historique Git du coffre.
 */
import { clotureAvecMeta } from './cloture-meta'
import { wikilink } from './wikilink'

export const fidelite = [clotureAvecMeta, ...wikilink].flat()
