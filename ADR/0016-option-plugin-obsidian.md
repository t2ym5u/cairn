# 0016. L'option plugin Obsidian : étudiée, pas retenue, gardée ouverte

- **Statut** : proposé
- **Date** : 2026-10-28
- **Portée** : personal-hub

## Contexte

ADR-0014 a fait de Cairn le seul point d'entrée et abandonné Obsidian. Une
question revient depuis, et elle mérite une réponse écrite plutôt qu'un débat
rouvert à chaque arbitrage : **Cairn pourrait-il être un plugin Obsidian
plutôt qu'une application ?**

L'argument pour est sérieux. ADR-0014 l'énonce lui-même : sans Obsidian,
« l'éditeur doit être suffisant », le test d'aller-retour Milkdown devient
« une ligne de vie », et il reste « une dette d'édition à solder ». Les
derniers chantiers le confirment : `BlockEditor.vue`, `SourceEditor.vue` et
`NewNote.vue` sont en cours de modification au moment où cet ADR est écrit.
L'éditeur est la partie du produit qu'Obsidian fait déjà bien, et c'est celle
qui nous coûte le plus.

L'architecture rend la question concrète. ADR-0002 a posé une couche de ports,
ADR-0013 a séparé noyau et fonctionnalités, et `architecture.test.ts` interdit
au domaine d'importer Tauri. Ordres de grandeur actuels, tests exclus :

| Couche | Lignes | Dépend de Tauri |
|---|---|---|
| `domain/` | ~4 500 | non |
| `features/` | ~7 400 | adaptateurs seulement |
| `ui/` | ~5 700 | non, mais Vue et Milkdown |
| `adapters/` | ~1 300 | oui |

Le domaine et la plupart des fonctionnalités sont donc, en principe,
déplaçables derrière un autre `Platform`.

## Ce qu'Obsidian couvre

Un plugin Obsidian est du TypeScript exécuté dans Electron, avec accès à Node
sur ordinateur. Rien de ce que fait Cairn n'est hors de portée technique :

| Cairn | Dans Obsidian |
|---|---|
| Entités typées, propriétés éditables | Properties (natif) |
| Blocs ` ```hub ` et leurs vues | `registerMarkdownCodeBlockProcessor` ; Bases (natif) pour une part |
| Renommage avec réécriture des liens | natif |
| Encadrés, mermaid, wikilinks, rétroliens | natifs — Cairn a d'ailleurs adopté leurs conventions |
| Cellules Deno, whisper.cpp, sherpa-onnx | `child_process`, plugin marqué `isDesktopOnly` |
| Index SQLite | sql.js / wasm, ou l'API `metadataCache` |
| Vues (tableau de bord, agenda, Gantt, décisions) | `ItemView`, dans lesquelles Vue se monte |
| Clé d'API au Trousseau | `security` via `child_process` |

## Options envisagées

| Option | Éditeur | Refus (ADR-0014) | Écrivain unique (ADR-0001) | Licence | Coût |
|---|---|---|---|---|---|
| A. Statu quo : application Tauri | à maintenir nous-mêmes | ferme | garanti | libre | dette d'édition continue |
| B. Assemblage de plugins communautaires | Obsidian | aucun | aucun | Obsidian propriétaire, plugins libres | faible au départ, élevé à l'usage |
| C. Un plugin Obsidian « Cairn » dédié | Obsidian | après coup seulement | non | Obsidian propriétaire | réécriture des adaptateurs et de l'UI de vue |
| D. Hybride : Obsidian édite, Cairn structure | Obsidian | partiel | non | mixte | déjà écarté par ADR-0014 |

**B** est écartée d'emblée. Empiler Dataview, Tasks, Templater, QuickAdd,
Meta Bind, Kanban, Linter et une dizaine d'autres, c'est reconstruire
exactement le fourre-tout décrit dans le README : un outil non opinionné, des
méthodes posées par-dessus, et une structure qui tient par la discipline.
**D** a déjà été écartée par ADR-0014 : deux applications sur un coffre, deux
endroits où chercher et ranger.

Le vrai choix est entre **A** et **C**.

## Ce qui empêche C

### 1. Un plugin ne peut pas refuser

C'est l'obstacle principal, et il touche le cœur du produit. ADR-0014 a
décidé que « le modèle refuse » : limite de projets actifs, inbox à vider,
revue obligatoire. `domain/creation.ts` le dit en une phrase :

> refusing here rather than in the interface is what makes it impossible to
> route around by creating a project from somewhere else.

Dans Obsidian, « somewhere else » est partout : l'explorateur de fichiers, la
commande « nouvelle note », un autre plugin, Obsidian Sync, Git, le Finder.
L'API n'offre aucun crochet avant écriture : `vault.on('create')` et
`vault.on('modify')` arrivent **après** le fait. Un plugin peut donc :

- **avertir** — option qu'ADR-0014 a écartée nommément : « un avertissement
  qu'on peut ignorer sera ignoré » ;
- **défaire après coup** — supprimer ou repasser en pause le projet créé en
  trop, ce qui est un geste fait tout seul, contraire au principe
  « des propositions, jamais des gestes faits tout seuls » ;
- **détourner les méthodes internes d'Obsidian** (*monkey-patching*) — fragile,
  cassé à la première mise à jour, et toujours contournable par le disque.

Le refus ne tient que dans l'interface de Cairn, et seulement tant qu'on
passe par elle. C'est un refus de discipline, pas de modèle.

### 2. L'écrivain unique disparaît

ADR-0001 suppose une seule instance qui écrit et garantit la cohérence entre
fichier et index. Sous Obsidian, chaque plugin et chaque synchronisation
écrit. Deux fonctionnalités en dépendent directement :

- **l'annulation**, qui refuse si le coffre a changé depuis — sa détection
  devient bruitée par des écritures qu'elle ne connaît pas ;
- **le journal des opérations**, qui ne consigne plus qu'une partie de ce qui
  déborde d'une note.

### 3. L'éditeur gagné n'est pas celui qu'on a choisi

ADR-0009 a retenu un éditeur **par blocs**, menu `/`, poignées `⠿` et `+`.
Obsidian édite en CodeMirror 6 avec aperçu en direct : excellent, mais orienté
ligne, sans poignées de bloc. Passer à C, c'est abandonner ADR-0009 autant que
le maintenir. Le gain sur la dette d'édition est réel, mais il s'accompagne
d'un renoncement de forme.

### 4. La plateforme n'est pas libre

Le `CLAUDE.md` racine pose « open source et gratuit » comme principe
transverse. Obsidian est gratuit, propriétaire, et son éditeur fixe seul
l'API. Le format Markdown borne le risque — les notes survivent à Obsidian
comme à Cairn — mais **le code du produit**, lui, deviendrait dépendant
d'une API qu'on ne contrôle pas.

### 5. La dispersion d'un étage plus haut

ADR-0014 constatait que Cairn était « devenu un endroit où se disperser ».
Dans Obsidian, ce risque est structurel : un gestionnaire de plugins à portée
de clic, un thème à changer, un CSS à retoucher. Rien de cela ne se désactive
depuis un plugin.

## Décision

**On ne migre pas. ADR-0014 tient.**

La raison principale est le point 1 : le refus est ce qui distingue Cairn d'un
coffre Obsidian bien organisé, et c'est précisément ce qu'un plugin ne peut pas
garantir. Migrer reviendrait à rétablir la situation que ce produit existe
pour quitter, avec un meilleur éditeur.

En revanche, l'option C est **gardée ouverte**, à coût nul, par deux règles :

1. **Le domaine reste indépendant du lecteur.** Ce que `architecture.test.ts`
   impose déjà pour Tauri s'étend à Milkdown : aucune règle métier ne vit dans
   l'éditeur. Un refus, une validation, une normalisation passent par le
   domaine.
2. **Le format reste lisible par Obsidian.** Les conventions déjà alignées —
   encadrés, wikilinks, mermaid, frontmatter — ne divergent pas sans ADR.

## Conséquences

Acquis :

- la question « et si c'était un plugin ? » a une réponse écrite, et un
  critère pour la rouvrir plutôt qu'une impression ;
- le choix d'ADR-0014 est confirmé sur son argument fort, pas par inertie.

Coûts assumés :

- **la dette d'édition reste à nous.** C'est le prix de la contrainte ferme,
  et cet ADR l'accepte explicitement plutôt que de la découvrir chantier après
  chantier.
- **Tauri, Rust à la compilation et la maintenance des adaptateurs restent.**

À revérifier — **cet ADR est à rouvrir si l'un de ces signaux apparaît** :

- **l'éditeur absorbe l'essentiel de l'effort** : sur un trimestre, plus de la
  moitié des commits touchent `BlockEditor.vue`, `SourceEditor.vue` ou
  `ui/milkdown/`, au détriment des fonctionnalités de structure ;
- **les refus sont contournés en pratique** : si la limite de sujets est
  levée « pour la forme », le refus ferme ne vaut plus que celui d'un plugin,
  et l'argument principal tombe. Le plafond du réglage est passé de 50 à 100
  pour un coffre client qui suit cinquante sujets ; la valeur par défaut reste
  à cinq. C'est légitime, mais c'est la valeur *effective* de ce réglage qu'il
  faut regarder : un refus qui ne se déclenche jamais n'en est plus un ;
- **Obsidian expose un crochet avant écriture** dans son API publique — le
  point 1 serait alors à réévaluer ;
- **la licence ou l'API d'Obsidian change** dans un sens qui modifie le point 4.

Si C devait être retenue un jour, ce serait par un nouvel ADR remplaçant
ADR-0014, ADR-0009 et une partie d'ADR-0002 — pas par glissement.

## Alternatives écartées

- **Migrer maintenant vers C.** Meilleur éditeur, moins de code, mais le
  produit perd ce qui le justifie.
- **Prototyper C « pour voir ».** Un prototype de plugin démontrerait ce qui
  est déjà acquis — la faisabilité technique — sans trancher la question, qui
  n'est pas technique.
- **Ne rien écrire.** La question reviendrait à chaque difficulté d'édition, et
  serait tranchée par fatigue plutôt que par critère.
