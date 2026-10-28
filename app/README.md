# personal-hub — application

Tauri v2 + Vue 3 + TypeScript + Tailwind v4.

## Lancer

```bash
pnpm dev           # interface seule, dans le navigateur, sur l'adaptateur factice
pnpm tauri dev     # application native, adaptateur Tauri
pnpm test          # vitest
pnpm typecheck     # vue-tsc
pnpm lint          # biome check
pnpm format        # biome check --write
```

**Un outil, et ce qu'il ne couvre pas.** Biome range et signale ; les règles
**propres au produit** restent des tests : `architecture.test.ts` tient les
couches, `i18n/i18n.test.ts` tient la traduction, `templates.test.ts` tient les
gabarits. Un test échoue avec une explication ; une règle d'outil se contourne
d'un commentaire.

### Ce que Biome ne voit pas

**Biome ne lit que le bloc `<script>` d'un `.vue`** — soit la moitié du code de
`src/` ici. Trois conséquences, mesurées :

- **Les gabarits ne sont pas formatés.** Dette assumée, inscrite dans la
  ROADMAP : il n'y a pas d'équivalent.
- **Deux règles ont été reprises en tests** (`src/templates.test.ts`), parce
  qu'elles avaient attrapé de vrais défauts : aucune boucle `v-for` n'éclipse
  une liaison injectée — le piège qui a mordu quatre fois avec `t` — et chaque
  `v-html` porte sa justification écrite.
- **Deux règles sont désactivées sur les `.vue`**, et c'est obligatoire :
  `noUnusedImports` et surtout `useImportType`, qui convertissait en
  `import type` des valeurs dont seul le gabarit se sert — **effaçant l'import
  à l'exécution**. `vue-tsc` couvre ce besoin, lui.

`src/style.css` sort aussi du périmètre : Biome ne sait pas lire `@apply`.

Une convention subsiste du passage de Prettier, et elle reste bonne : **pas
d'expression à plusieurs instructions dans un gabarit** — ces gestes vont dans
une fonction nommée, qui dit mieux ce que fait le bouton que sa mécanique.

`pnpm dev` ne demande **ni Rust ni compilation** : hors contexte Tauri,
`src/adapters/index.ts` retombe sur l'adaptateur factice, amorcé avec un jeu de
notes d'exemple. C'est le gain immédiat de la couche de ports (ADR-0002).

## Organisation

```
src/
├── domain/      modèle et indicateurs — TypeScript pur, aucune dépendance plateforme
│   ├── types.ts        les six entités
│   ├── frontmatter.ts  découpage et recomposition Markdown + YAML
│   └── kpi.ts          indicateurs, fonctions pures
├── ports/       les interfaces que l'interface consomme
├── adapters/
│   ├── mock/    en mémoire, pour développer sans Tauri
│   └── tauri/   coffre, index SQLite, shell — le noyau
├── features/    une fonctionnalité par dossier
│   ├── types.ts        ce qu'une fonctionnalité déclare
│   ├── index.ts        le registre
│   └── transcription/  feature.ts + domain/ + adapters/ + ui/
└── ui/          composants Vue du host
    ├── dismiss.ts      fermer un panneau : Échap, ou un clic à côté
    └── typing.ts       le curseur est-il dans un champ — voir « Raccourcis »
```

**Deux découpages, pas un.** Le noyau — coffre, index, frontmatter, vues —
reste organisé par couche, parce qu'il n'a pas de fonctionnalités à séparer :
c'est le produit. Ce qui est optionnel vit sous `features/`, dossier par
dossier, avec son domaine, ses adaptateurs et son interface côte à côte.

### Une fonctionnalité

Chacune expose un `feature.ts` qui déclare ce qu'elle est et ce qu'elle
apporte :

```ts
export const transcription: Fonctionnalite = {
  id: 'transcription',
  label: 'Transcription',
  description: '…',
  reglage: 'transcription', // la clé de réglage qui l'éteint
  permissions: ['shell:allow-execute'],
  note: {
    // sa section dans une note
    composant: Transcription,
    visible: (c) => c.mode === 'apercu' && isMeeting(c.entity) && !!c.entity.audio,
    props: (c) => ({ meeting: c.entity, transcriber: c.platform.transcriber }),
  },
}
```

`NoteVue` rend `apportsNote(FONCTIONNALITES, contexte)` : elle connaît la
_forme_ d'une contribution, jamais la liste. Ajouter une fonctionnalité, c'est
un dossier et une ligne dans `features/index.ts` — le host ne bouge pas.

### Multi-langue : l'interface se traduit, le format non

Quatre surfaces étaient en français, **une seule** suit la langue choisie :

| Surface                                            | Traduite ? | Pourquoi                                                                                                                                       |
| -------------------------------------------------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Textes de l'interface                              | **oui**    | C'est ce que le multi-langue veut dire.                                                                                                        |
| Clés de frontmatter (`titre`, `statut`, `domaine`) | **non**    | C'est le format de fichier. Les traduire par utilisateur rendrait les coffres non portables et casserait la compatibilité Obsidian (ADR-0001). |
| Valeurs de champs (`actif`, `a-faire`)             | **non**    | Même raison : elles sont indexées, requêtées, comparées.                                                                                       |
| Grammaire `hub` et variables de modèle             | **non**    | Tapées par l'utilisateur **et stockées dans ses notes**. Des alias anglais ne casseraient rien ; une traduction casserait l'existant.          |

Conséquences pratiques :

- `domain/i18n.ts` porte la recherche, l'interpolation, le repli et la règle
  de pluriel — « 0 note » en français, « 0 notes » en anglais. C'est cette
  règle qui justifie un module plutôt qu'un littéral.
- **Le domaine n'apprend aucune langue.** Il expose des clés (`field.due`,
  `bucket.overdue`, `signal.dormant`) et reçoit un traducteur quand il doit
  composer du texte. Il reste testable sans catalogue.
- **Les messages d'une fonctionnalité vivent dans `features/<id>/i18n/`.** La
  supprimer emporte ses chaînes ; un greffon pourra livrer les siennes.
- Une erreur affichée porte une clé, pas une phrase (`domain/errors.ts`) : un
  adaptateur sait _ce qui_ a échoué, pas dans quelle langue on le lit.

Cinq tests tiennent l'ensemble (`src/i18n/i18n.test.ts`) : clés alignées
entre langues, clés de fonctionnalité rangées sous leur identifiant, aucune
clé morte, **aucune clé manquante**, aucun français en dur dans un gabarit ou
une table de libellés. Une traduction se dégrade en silence ; sans eux elle
pourrirait.

Les deux sens comptent, et pour des raisons différentes. Une clé morte est du
poids mort. Une clé manquante, elle, **s'affiche** : l'interface met le nom de
la clé là où un libellé devait être. C'est ce qu'un renommage à moitié fait
produit, et ce que l'ADR-0015 raconte en détail.

### Les règles de couches sont testées, pas écrites

`src/architecture.test.ts` refuse :

- un import de `@tauri-apps/*` hors d'un dossier `adapters/` ;
- un fichier de `domain/` qui connaîtrait une interface ou un adaptateur ;
- une fonctionnalité qui en importerait une autre (une exception, déclarée :
  la transcription réutilise la conversion audio) ;
- une permission Tauri déclarée par une fonctionnalité mais non accordée.

Une règle qui ne tient que par discipline est exactement ce que ce produit
reproche à Obsidian.

## Vues

- **Tableau de bord** — indicateurs, précédés du **résumé du jour**.
- **Agenda** — actions ouvertes et réunions par tranche temporelle.
- **Décisions** — journal chronologique, filtrable par projet.
- **Recherche** — plein texte, filtres, extraits surlignés.

## Dates : jamais d'arithmétique en millisecondes

Les décalages de jours passent par `Date.setDate()`. Une semaine ne fait pas
toujours 7 × 86 400 000 ms : à un changement d'heure, l'addition décale d'un
jour entier et fait basculer des échéances dans la mauvaise tranche. Les durées
approximatives (un âge en jours) restent acceptables ; les bornes de jour ou de
semaine, non.

## Rechargement incrémental

Le surveillant de fichiers rend **ce qui a changé**, pas seulement qu'il y a eu
changement, et l'adaptateur **filtre ses propres écritures**. Chaque événement
relit un seul fichier et met à jour une seule entrée d'index.

La version précédente relisait tout le coffre et reconstruisait tout l'index à
chaque enregistrement : invisible sur douze notes, rédhibitoire sur quelques
milliers. `recharger()` complet est désormais réservé à l'ouverture d'un coffre.

L'adaptateur complète aussi le `.gitignore` du coffre à l'ouverture : les
enregistrements audio n'ont rien à faire dans l'historique Git, et c'est
irréversible une fois commité.

## Réglages

`domain/settings.ts` porte le schéma, les défauts et la validation champ par
champ : une configuration partielle est complétée, une valeur hors liste
retombe sur son défaut, une configuration corrompue ne bloque jamais le
démarrage. Les composants les reçoivent par injection
(`ui/settings-context.ts`), et les adaptateurs y lisent les chemins de modèles
plutôt que d'entretenir leurs propres clés.

Le thème a **quatre états** : « système » ne pose aucun attribut et laisse
`prefers-color-scheme` décider ; clair et sombre posent `data-theme` sur la
racine ; « perso » pose une base puis écrase les jetons redéfinis. La variante
`dark` de Tailwind est redéfinie en conséquence dans `style.css`.

## Couleurs : jetons sémantiques uniquement

**Aucune couleur n'est écrite dans un composant** (ADR-0010). Les composants ne
nomment que des rôles — `bg-surface`, `text-doux`, `border-bordure`,
`text-alerte` — définis dans `style.css` et redéfinissables à l'exécution.
Les variantes `dark:` n'existent plus : le mode sombre est l'affaire du jeton.

Vérification mécanique — cette commande doit ne **rien** rendre :

```bash
grep -rhoE '\b(bg|text|border|outline|divide)-(stone|sky|amber|red|emerald|white|black)[a-z0-9/-]*' src --include='*.vue'
```

## Raccourcis clavier

Calqués sur Visual Studio Code, désactivables dans les réglages.

| Raccourci     | Mode Source (lignes)  | Mode Édition (blocs) |
| ------------- | --------------------- | -------------------- |
| `⌥↑` / `⌥↓`   | déplacer la ligne     | déplacer le bloc     |
| `⇧⌥↑` / `⇧⌥↓` | dupliquer la ligne    | dupliquer le bloc    |
| `⌘⇧K`         | supprimer la ligne    | supprimer le bloc    |
| `⌘D`          | occurrence suivante   | —                    |
| `⌘L`          | sélectionner la ligne | —                    |
| `⌘/`          | commenter             | —                    |
| `⌘]` / `⌘[`   | indenter              | sortir / rentrer     |
| `⌘F`          | rechercher            | —                    |

La transposition est volontaire : VS Code déplace des **lignes**, l'éditeur par
blocs manipule des **blocs** (`ui/milkdown/block-commands.ts`). Déplacer une
ligne au milieu d'une liste n'aurait pas de sens dans un document structuré.
Les commandes sont inertes aux extrémités du document plutôt que d'avaler la
touche — c'est testé.

### Ce que la fenêtre garde, et ce qu'elle rend

Un raccourci de fenêtre est posé sur `window` : il se déclenche **après** celui
qui avait le focus, et ni CodeMirror ni ProseMirror n'arrêtent l'événement en
remontant — ils se contentent d'un `preventDefault()`. Une touche que les deux
réclament s'exécutait donc deux fois.

`ui/typing.ts` tranche. `⌘[` `⌘]` `⌘←` `⌘→` reviennent à qui tient le curseur :
les deux premières sont dans le tableau ci-dessus **et** liées par Milkdown,
les deux autres sont celles du système pour aller au début et à la fin de la
ligne. `⌘\`, `⌘K` et `⌘O` restent à la fenêtre, parce qu'aucun éditeur ne les
demande et que « Aller à » se veut justement depuis une note.

## Fidélité de l'éditeur par blocs

Un éditeur WYSIWYG **réécrit** le fichier Markdown à chaque enregistrement.
`src/ui/milkdown.test.ts` est la garantie que nos constructions y survivent :
clôtures ` ```hub ` et ` ```ts run `, wikilinks, cases à cocher, et surtout la
**stabilité** — un second aller-retour ne doit plus rien modifier.

Deux correctifs, séparés selon leur espérance de vie (ADR-0009) :
`milkdown/fence-meta.ts` est une rustine appelée à disparaître,
`milkdown/wikilink.ts` est une fonctionnalité durable.

**Toute construction nouvelle doit entrer dans le document du test avant
d'entrer dans le produit.**

## Langue : code anglais, coffre français

**Tout le code est en anglais** — identifiants, types, noms de fichiers,
commentaires, titres de tests et clés d'interface (ADR-0015).

Deux choses ne le sont pas, et ce sont les deux choses que l'utilisateur lit ou
écrit :

- **les valeurs des catalogues `i18n/`**, en français et en anglais : c'est la
  prose affichée. Aucun renommage automatique ne doit les traverser — une passe
  qui l'a fait y a écrit « Board de bord » ;
- **le format du coffre** : clés du frontmatter, grammaire des blocs `hub`,
  variables de modèle, noms des dossiers. L'utilisateur les tape à la main dans
  ses fichiers ; les traduire créerait deux dialectes de coffre selon la langue
  de l'interface.

La règle qui tranche les cas limites : **un mot qui traverse le disque ou
l'écran est une donnée, et une donnée ne se renomme pas.** C'est pourquoi
`valeur`, `heure`, `texte`, `lien`, `agregat` et `dormants` sont restés
français jusque dans le code qui les lit.

La traduction des champs tient dans `domain/frontmatter.ts` (`TO_DISK` /
`TO_CODE`). **Tout champ nouveau doit y avoir son entrée**, sans quoi il serait
écrit en anglais dans le coffre.

## Règles

- Aucun `import` de `@tauri-apps/*` hors de `src/adapters/tauri/` (ADR-0002).
- Aucun Rust applicatif : `src-tauri/src/lib.rs` ne fait qu'enregistrer les
  plugins officiels (ADR-0005).
- `domain/` reste testable sans navigateur ni Tauri.
- Ne jamais toucher aux correctifs Milkdown sans relancer `milkdown.test.ts`.
- Tout nouveau composant utilise des jetons, jamais une couleur en dur.
- Tout champ d'entité nouveau entre dans la table de traduction du frontmatter.

## Interface

- **Sidebar** : filtre rapide via l'index, arborescence repliable par type ou
  par dossier, tri. Se plie et se déplie par le bouton de l'en-tête ou `⌘\`,
  et l'état survit au redémarrage. Le bouton ◎ y révèle la note courante.
- **Recherche avancée** : vue dédiée avec extraits surlignés (`snippet()` de
  FTS5), filtres par type, tag, projet et plage de dates. Petite grammaire :
  plusieurs mots sont tous requis, `"entre guillemets"` cherche l'expression
  exacte, `-mot` exclut. **Titre, contenu et tags sont indexés.**
- **Onglets** : plusieurs notes ouvertes simultanément, fermeture, nettoyage
  automatique des onglets dont le fichier a disparu du coffre.
- **Note** : trois modes. _Aperçu_ rend le Markdown et exécute les blocs
  ` ```hub `. _Édition_ est l'éditeur par blocs Milkdown, avec menu « / »
  d'insertion (titres, listes, cases à cocher, citation, séparateur, blocs de
  requête, cellules exécutables). _Source_ est CodeMirror sur le Markdown brut.
  Les deux éditeurs sont chargés à la demande, enregistrement différé de 600 ms.
- **Propriétés éditables** : le frontmatter s'édite avec des contrôles typés —
  statut en liste fermée, dates en sélecteur, projet et participants en
  références vers de vraies entités, tags en pastilles avec complétion.
  `jalons` reste en lecture et se modifie dans l'éditeur Markdown.
- **Gestion des tags** : inventaire avec comptage, renommage, fusion (renommer
  vers un tag existant) et suppression, appliqués à tout le coffre.
- **Renommer, déplacer, supprimer** une note depuis le menu ⋯. Un déplacement
  **réécrit tous les wikilinks qui visent la note** ; la suppression demande
  confirmation et prévient que les liens entrants resteront orphelins.
- **Ouvrir le dépôt** : un projet portant un champ `depot` affiche un bouton
  qui l'ouvre dans VS Code, Cursor ou l'application par défaut — par le schéma
  d'URL de l'éditeur, donc sans dépendre du binaire `code` dans le PATH.
- **Rétroliens** sous chaque note.
- **Réglages** (⚙) : thème clair / sombre / système, couleur d'accent, taille du
  texte, largeur de la colonne des notes (`full` pour la pleine largeur) ; activation de chaque fonctionnalité (audio, transcription, extraction,
  cellules, blocs de requête) ; mode d'ouverture d'une note, langue de
  transcription, moteur d'extraction, chemins des modèles, seuil de projet
  dormant.
- **Nouvelle note typée** : le type choisi détermine le dossier et pré-remplit
  les champs obligatoires.
- **Tri** par modification, création, échéance ou titre, dans les deux sens. Les
  entités sans valeur pour le critère partent en fin de liste quel que soit le
  sens.
- **Enregistrement audio** : sélection des entrées, mixage micro + son système,
  minuteur et niveau. L'arrêt crée une réunion qui porte le fichier.
- **Cellules de code** ` ```ts run ` : exécutées par Deno, sortie réécrite dans
  la note comme clôture ` ```sortie `.
- **Dossiers** : à la création, un dossier libre peut être saisi (les dossiers
  existants sont proposés) ; un dossier inexistant est créé. La sidebar bascule
  entre « par type » et « par dossier ».
- **Transcription** : sur une réunion portant un enregistrement, bouton dédié,
  choix de la langue, avancement en direct. Le texte est inséré dans le corps
  sous `## Transcription` ; une transcription précédente est remplacée.
- **Extraction** : une fois la transcription présente, choix du moteur (Ollama
  local ou Claude) et extraction des actions et décisions, insérées sous
  `## Compte rendu`.

## Requêtes

`Critere` est la seule porte d'entrée aux données (ADR-0006) : déclaratif,
sérialisable, aucun SQL exposé. C'est ce qui permettra aux pages custom —
blocs ` ```hub ` et cellules TypeScript — d'interroger le coffre sans sortir du
bac à sable.

Dans une note, un bloc s'écrit ainsi :

    ```hub
    titre: Actions ouvertes
    vue: table
    types: [action]
    statuts: [a-faire, en-cours]
    trier: [{champ: echeance, sens: asc}]
    ```

Les filtres sont `texte`, `contexte`, `types`, `projet`, `statuts`, `tags`,
`depuis`, `jusqu`, `trier` et `limite` — `contexte` lisant le `domaine:` d'une
note. `vue` vaut `table`, `liste`, `compteur` ou `barres`. La vue `barres` exige
`grouperPar` et produit une agrégation calculée en SQL. Une clé inconnue, un
type inexistant ou un champ hors liste **lèvent une erreur affichée dans la
note** plutôt que de produire un résultat silencieusement faux.

Une cellule peut déclarer ses requêtes en tête ; leurs résultats sont injectés
comme constante `hub`, la cellule n'ayant elle-même aucun accès au disque ni au
réseau :

    ```ts run
    /* hub
    ouvertes: { types: [action], statuts: [a-faire] }
    */
    console.log(`${hub.ouvertes.length} actions ouvertes`)
    ```

`src/adapters/tauri/sql.ts` construit le SQL et traduit la saisie vers FTS5.
Tout est cité avant d'atteindre SQLite : `OR`, `NEAR` ou `*` tapés par
l'utilisateur sont du texte, jamais des opérateurs.

L'index porte une **version de schéma** : l'index étant intégralement
reconstructible depuis le coffre (ADR-0001), un changement se règle en
supprimant les tables et en les recréant, sans migration de données à écrire. Deux règles y sont tenues par les
tests : les noms de champs passent par une table de correspondance fermée, les
valeurs par des paramètres liés. Une saisie libre est échappée vers FTS5 terme
par terme, ce qui neutralise `OR`, `NEAR` et `*`.

## Prérequis

- **Deno** sur le PATH, pour les cellules de code (ADR-0003).
- **Ollama** lancé (`ollama serve`) et/ou une clé d'API Anthropic dans le
  Trousseau, pour l'extraction :
  `security add-generic-password -s personal-hub -a anthropic -w <clé>`
- **whisper.cpp** sur le PATH (`brew install whisper.cpp`) et un modèle ggml,
  pour la transcription (ADR-0008). Chemin par défaut :
  `~/.cache/whisper/ggml-tiny.bin`. Pour le français, préférer
  `ggml-large-v3-turbo` (~1,6 Go).
- **BlackHole** et un périphérique agrégé, pour capter le son d'une visio.
  Le micro seul fonctionne sans rien installer.

## Sécurité

- CSP verrouillée dans `tauri.conf.json`.
- `shell:allow-execute` n'autorise que `deno run --no-prompt --quiet` et
  `whisper-cli -m … -f … -l …` et la lecture d'une seule entrée du Trousseau,
  tous chemins et arguments figés.
- `src-tauri/Info.plist` porte `NSMicrophoneUsageDescription` : sans cette clé,
  macOS refuse l'accès au micro.
- `capabilities/default.json` restreint le plugin HTTP à `api.anthropic.com` et
  `localhost:11434`, et la portée du système de fichiers à `$HOME`. Ces
  restrictions sont appliquées par le cœur Rust, hors du webview (ADR-0004).

## État

| Port              | Factice                           | Tauri                                                          |
| ----------------- | --------------------------------- | -------------------------------------------------------------- |
| `VaultPort`       | en mémoire, jeu d'exemple         | **câblé** (`plugin-fs`, `plugin-dialog`) — lecture et écriture |
| `ShellPort`       | partiel                           | **câblé** (`plugin-opener`)                                    |
| `IndexPort`       | sous-chaîne en mémoire            | **câblé** (`plugin-sql`, FTS5, agrégation)                     |
| `AudioPort`       | capture réelle, écriture en échec | **câblé** (`getUserMedia`, mixage, BlackHole)                  |
| `RunnerPort`      | échoue explicitement              | **câblé** (Deno via `plugin-shell`)                            |
| `CapturePort`     | sans effet                        | **câblé** (raccourci global, seconde fenêtre)                  |
| `TranscriberPort` | échoue explicitement              | **câblé** (whisper.cpp, conversion Web Audio)                  |
| `ExtractorPort`   | échoue explicitement              | **câblé** (Ollama et Claude, ADR-0004)                         |

Un port non câblé **échoue explicitement** plutôt que de renvoyer du faux : une
fonctionnalité absente doit se voir.
