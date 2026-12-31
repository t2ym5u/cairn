# Pièges (chacun a cassé pour de vrai)

Une entrée par problème qui peut revenir, ajoutée dans le changement qui le corrige.

## Dépendances

- **Monter tous les paquets `@milkdown/*` ensemble, dans la même plage.** Le
  2026-12-30, onze paquets étaient en `^7.23.0` et quatre figés à `7.23.0`
  (`plugin-clipboard`, `cursor`, `indent`, `trailing`). La mise à jour a monté les
  premiers en 7.28.1 et laissé les autres : pnpm a installé deux copies de
  `@milkdown/ctx`, et TypeScript a refusé de mélanger leurs `Ctx`
  (`Property '#private' … refers to a different member`). Parade : aucune version
  figée isolée dans une famille de paquets. Détecté par : `pnpm typecheck`.
- **Ne pas passer à TypeScript 7 tant que `vue-tsc` ne le suit pas.** TypeScript 7
  n'expose plus l'API JavaScript dont `vue-tsc` dépend : `vue-tsc` plante sur
  `ERR_PACKAGE_PATH_NOT_EXPORTED` (essayé le 2026-12-30). Le plugin reste sur la même
  version, puisqu'il vérifie les types du domaine de l'application. Détecté par :
  `pnpm typecheck`.
- **Aligner les greffons Tauri JavaScript et leurs crates.** Monter
  `@tauri-apps/plugin-*` sans `cargo update` laisse deux versions qui ne se
  correspondent plus. Parade : `cargo update` puis `cargo check` dans
  `app/src-tauri/` à chaque montée de `@tauri-apps/*`.

## Rendu

- **Régler la police de Mermaid par `--mermaid-fontFamily`, pas par `initialize`.**
  Mermaid 13 (2026-12-30) ignore `fontFamily` dans sa configuration, sans erreur, et
  dessine en Arimo. Parade : la variable CSS posée sur le conteneur
  (`MermaidBlock.vue`). Détecté par : rien d'automatique — vu à l'écran en lisant la
  police calculée sur le texte du SVG. Toute montée majeure d'un composant de rendu se
  vérifie dans le navigateur.
- **Résoudre les couleurs du thème avant de les donner à Mermaid.** Son thème `base`
  dérive des couleurs de celles qu'on lui passe : un `var(--…)` le fait refuser tout le
  diagramme (« Unsupported color format »). Parade : `features/diagrams/domain/theme.ts`.
  Détecté par : ses tests.

## Gabarits Vue

- **Lancer `pnpm build` après toute réécriture scriptée d'un `.vue`.** Une balise
  mal fermée passe les tests unitaires (aucun composant n'y est monté) et `vue-tsc` ; seul le build
  l'attrape. C'est arrivé deux fois le même jour.
- **Une prop doit porter le nom que le composant déclare.** `:view-active` sur un
  composant qui déclare `vueActive` ne lie rien : Vue pose l'attribut sur l'élément
  racine, `vue-tsc` l'accepte, la prop reste `undefined`. Trois cas trouvés le
  2026-10-28. Détecté par : `architecture.test.ts` (« binds every prop »).
- **Une référence de gabarit doit désigner une variable qui existe.** Cinq `ref="…"`
  restés en français après le passage à l'anglais faisaient planter les éditeurs.
  Détecté par : `architecture.test.ts` (« binds every template ref »).
- **Aucune prose dans une moustache.** Treize libellés vivaient dans `{{ … }}` et
  restaient en français dans l'interface anglaise. Détecté par : `i18n.test.ts`.
- **Biome lit les gabarits en mode expérimental**
  (`html.experimentalFullSupportEnabled`) : une montée de Biome peut changer formatage
  et diagnostics. Relire son diff après chaque montée.

- **Un composant ne relit pas ce qu'il fournit lui-même.** `inject` lit les
  fournitures du parent ; pour la racine, celles de l'application. `App.vue`
  fournissait le traducteur puis le relisait par `useT()`, et retombait sur le
  catalogue français : sa barre du haut restait en français dans l'interface
  anglaise, jusqu'au 2026-12-30. Parade : la racine lit son propre `computed`.
  Détecté par : `i18n.test.ts` (« the roots »).

## Clavier

- **Un raccourci de fenêtre passe après celui de l'éditeur.** Posé sur `window`, il se
  déclenche après CodeMirror ou ProseMirror, qui ne font que `preventDefault()`. ⌘[ et
  ⌘] indentaient une liste **et** remontaient l'historique ; ⌘← et ⌘→ bloquaient le
  curseur dans tous les champs. Parade : laisser à l'éditeur les raccourcis qu'il
  réclame ; ne garder à la fenêtre que ceux qu'aucun éditeur ne demande (⌘\, ⌘K).

## Tauri

- **Une capacité sans portée n'autorise rien.** `opener:allow-open-path` n'avait aucune
  portée, et les appelants passaient un chemin relatif au coffre : ouvrir un fichier
  dans son application native n'a jamais marché, sans erreur visible. Parade : une
  portée explicite, des chemins absolus (`absolutePath()`), et `onErrorCaptured` qui
  porte l'échec à la bannière.
- **Les tests d'adaptateurs ne voient pas le bac de connexions.** `SqliteIndex` est
  testé sur une connexion `node:sqlite` ; le vrai greffon en prend une dans un bac de
  dix à chaque requête, donc un `BEGIN` et son `COMMIT` ne tombent pas forcément sur la
  même. Seule l'application compilée le montre. L'index n'a donc pas de transactions :
  il se reconstruit depuis le coffre.
- **Une permission manquante ne se voit qu'à l'exécution.** `sql:allow-execute`
  absent : les tests passaient, l'application échouait. Parade : relancer
  `pnpm tauri dev` après tout changement de capacité.

## Coffre

- **Une note réécrite doit garder ses champs inconnus.** `toFile()` n'écrivait que
  l'entité typée : toute clé étrangère au modèle disparaissait à la première
  sauvegarde, et un champ connu écrit sous une autre forme (`variables:` en liste)
  aussi. Parade : `extra` repart tel quel. Détecté par : les tests de
  `domain/frontmatter.ts`.
- **Exclure `_modeles/` des gestes de masse.** Un modèle sortait en tête des notes non
  rattachées ; le rattacher rattachait toutes les notes créées depuis lui.
- **Lire un champ de référence par sa forme de lien, jamais comme du texte.** Le
  plugin et TaskNotes écrivent `projet: ["[[refonte]]"]` ; `text()` en faisait la
  chaîne `[[refonte]]` — rattachée à rien — et la réécrivait en chaîne à la
  première sauvegarde, jusqu'au 2026-12-30. Parade : `domain/references.ts`, qui
  lit la cible, la résout contre le coffre et rend la forme d'origine si rien n'a
  changé. Détecté par : `references.test.ts`.
- **Faire suivre l'onglet avant de supprimer l'ancien fichier.** Supprimer réveille la
  surveillance du coffre, qui ferme l'onglet de toute note introuvable. Renommer
  supprimait l'ancien fichier avant de faire passer l'onglet au nouveau nom : la note
  perdait son onglet et la vue retombait sur le tableau de bord. Seul l'adaptateur
  factice le montrait : il signale la suppression sur-le-champ, alors que le vrai
  ignore ses propres suppressions pendant deux secondes. Corrigé le 2026-12-30 ; parade :
  `renameNote` met à jour notes, piste et onglets, puis supprime. Détecté par :
  `e2e/note.e2e.ts`.
- **Comparer des dates de note par jour calendaire, pas par instant.** Une réunion
  datée du jour, lue à midi heure locale, passait « pas encore tenue » sous UTC :
  l'intégration continue tourne en UTC, la machine de développement en
  Europe/Paris, et le test passait en local. Corrigé le 2026-12-31 dans
  `meetingsWithoutFollowUp`. Parade : comparer des chaînes `AAAA-MM-JJ` en heure
  locale ; pour vérifier, `TZ=UTC pnpm test`. Les tests de cadence et de la démo
  échouent encore sous des fuseaux éloignés (Auckland, Los Angeles) : leurs aides
  calculent les dates en UTC.

## Dépôt public

- **Relire avant chaque envoi qu'aucun nom de client ni de l'employeur ne revient**,
  dans un fichier ou un message de commit. Aucun crochet ne le vérifie : l'historique a
  dû être réécrit une fois (2026-12-30).
