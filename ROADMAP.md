# ROADMAP

Ce qui vient, ce qui est écarté, et pourquoi. Les décisions déjà prises vivent
dans `ADR/` — ce document ne recense que ce qui reste ouvert.

**Le cap est celui d'ADR-0019 : Cairn est une application de bureau**
(`app/`), et le plugin Obsidian (`obsidian/`) la suit au mieux par le domaine
partagé. ADR-0019 remplace ADR-0018, qui avait fait l'inverse le 2026-11-02.
Les pistes propres à l'application sont reprises de la version du 2026-12-30
matin (`git show 1eaa6f8:ROADMAP.md`), où elles sont détaillées.

Une question reste ouverte : faire de l'application une base générique dont
Cairn, Gantt Live et Architexte seraient des modules (`docs/TO_DECIDE.md`).

---

## Le critère

**Une évolution doit répondre à une question qu'on se pose devant ses notes.**
« À faire maintenant » en est une. Un nouveau type de bloc, rarement.

Le pari du produit est que la structure soit portée par le modèle de données.
Plusieurs séances de suite ont autrefois porté sur l'éditeur — encadrés,
pliage, poignées, tableaux — et c'était **devenir un meilleur Obsidian**.
Reprendre l'application, c'est reprendre ce risque : chaque heure d'éditeur
est une heure qui ne sert pas ce pari. Le critère en est le garde-fou.

---

## Prochain

### Mesurer la lecture du disque

L'index est mesuré (`echelle.bench.test.ts`, 5 000 notes) et le pari
d'ADR-0005 tient largement :

| Opération | 5 000 notes |
|---|---|
| Reconstruction complète de l'index | ~220 ms |
| Recherche plein texte | ~11 ms |
| Filtre type + statut | ~1 ms |
| Rétroliens, agrégat | < 1 ms |
| Cosinus sur 5 000 vecteurs de 768 | ~9 ms |

**Ce qui n'est pas mesuré : la lecture des fichiers.** `lister()` ouvre cinq
mille fichiers par `plugin-fs`, et c'est là que se trouve le vrai coût au
démarrage — pas dans SQLite. Il faut pointer l'application sur un coffre réel
pour le savoir.

### Un code qu'un développeur peut reprendre

Fait le 2026-12-30 : intégration continue, versions d'outils fixées, lint du
plugin, doc de développeur (`AGENTS.md`, `CONTRIBUTING.md`, `docs/dev/`), tests
d'interface (Playwright), découpe d'`App.vue` (1 864 → 1 003 lignes) et de
`NoteView.vue` (693 → 471) le 2026-12-30. Reste :

- **Recette de l'installation sur une machine vierge** : le chemin a été
  rejoué sur une copie propre, sous macOS, avec des outils déjà installés ;
  jamais sur une machine neuve.

### Tenir le plugin à jour

- **Ses tests doivent tourner à chaque changement du domaine** : il lit
  `app/src` et `app/node_modules`, donc une refonte de l'application peut le
  casser sans qu'on le voie.
- **Valider la correspondance des champs TaskNotes sur le coffre réel** :
  jamais éprouvée hors du coffre de démarrage.
- **Sortir le domaine dans un paquet partagé** : la forme propre de cette
  dépendance, à faire quand son coût se fera sentir.
- **À revérifier** (ADR-0018) : un crochet avant écriture dans l'API
  d'Obsidian, la licence d'Obsidian, la santé de TaskNotes, l'offre de plugins
  de réunion.
- **La boutique communautaire d'Obsidian**, peut-être : ce que sa revue exige
  d'un plugin qui lance des processus est à vérifier avant d'y penser.

---

## Ouvert

| Évolution | Question à laquelle elle répond | Coût |
|---|---|---|
| Vues `hub` : `cartes`, `tendance`, `matrice` | « où en est chaque domaine ? », « ça monte ou ça baisse ? » | moyen chacune |
| Expressions en ligne | « combien reste-t-il ? », au fil d'une phrase | à instruire |
| Interroger `liens:`, puis des gabarits (`jira: ORS-128`) | « les sujets sans tableau de bord », « le ticket de ce sujet » | moyen |
| Un septième type fermé, `document` | « où est la documentation de l'application X ? » | une journée, si besoin |

### Autres vues de bloc `hub`

Le bloc rend `table`, `liste`, `compteur`, `barres`, `kanban`, `calendrier`,
`chronologie` et `gantt`, dans l'application comme dans le plugin. La requête
et la mise en forme des données sont dans le domaine partagé
(`features/hub/domain`) ; le rendu, lui, est écrit deux fois — en Vue dans
l'application, dans `obsidian/src/hub.ts` pour le plugin. Une vue ajoutée
coûte donc deux rendus.

| Vue | Ce qu'elle montre | Coût |
|---|---|---|
| `cartes` | une carte par note : titre, début du corps, en grille | moyen |
| `tendance` | un compteur dans le temps, par semaine | moyen — agréger sur une date, pas seulement grouper |
| `matrice` | deux champs croisés : domaine × statut | moyen — `agreger` ne groupe que sur un champ |
| `jauge` | un ratio : actions terminées sur total | très faible, mais `compteur` et `barres` couvrent presque tout |
| `graphe` | les notes et leurs liens | non — Obsidian le fait déjà |

Une vue n'a d'intérêt que si elle répond à une question qu'on se pose. Et
chaque vue est une dette d'affichage : elles partagent la requête, pas le
rendu. Le calendrier du bloc est encore un rendu distinct de celui de
l'agenda : une dette à solder avant d'en ajouter d'autres.

### Des expressions en ligne, à la manière de SilverBullet

Un bloc `hub` `vue: compteur` occupe un paragraphe pour afficher un nombre ;
une note de sujet voudrait écrire « il reste 4 actions ouvertes, dont 1 en
retard ». Obsidian n'a rien de natif pour ça.

La forme qui tiendrait les règles existantes :

- le critère reste un **`Criterion`**, jamais du code ni du SQL (ADR-0006) —
  une expression en ligne est un `compteur` sans cadre, pas un langage ;
- **ce qu'Obsidian affiche doit rester lisible** : la syntaxe retenue doit se
  dégrader en texte compréhensible, pas en ponctuation cassée. C'est la
  première contrainte à instruire ;
- l'éditeur par blocs doit la préserver à l'aller-retour, et c'est
  `milkdown.test.ts` qui le dira.

SilverBullet sert aussi de point de comparaison pour le plafond de
`Criterion` : au-delà, ADR-0006 prévoit une cellule TypeScript, et SilverBullet
montre une voie intermédiaire. À regarder le jour où une demande bute sur
`Criterion` sans justifier une cellule, pas avant.

### Cairn comme point d'entrée vers les applications dédiées

`liens:` existe : une table libellé → adresse ou chemin sur toute note,
affichée en pastilles sous le titre. Ce qui reste :

- **l'interroger.** Les liens ne sont pas dans l'index, donc aucun bloc `hub`
  ne répond à « les sujets sans tableau de bord ». Il faut une colonne ou une
  table de plus, et une montée de version du schéma SQLite. Dans le plugin,
  Bases le lit déjà.
- **les gabarits**, ensuite seulement. Le jour où il y a quarante notes, on ne
recopie pas `https://jira.example.com/browse/` quarante fois ; on écrit
`jira: ORS-128` et un gabarit réglé une fois fait le reste. Il faut une syntaxe
et un endroit pour la régler — les réglages du coffre.

**Ce qu'il ne faut pas faire : afficher ces applications dans Cairn.** Ni
iframe, ni client Jira maison — la CSP l'interdit (`default-src 'self'`), et
c'est une bonne chose. Le point d'entrée *lance* ; il n'absorbe pas.

### Autre chose que des sujets

Une documentation d'application est déjà une note rangée dans
`documentation/ors/`, avec `domaine: ors`. Rien à construire.

Si ça ne suffit pas, un compromis tient sans rouvrir ADR-0014 : **un septième
type fermé, `document`**, sans statut, son domaine mis en avant. Six types
fermés ou sept, le modèle refuse toujours. Si une deuxième demande du même
genre arrive (« et les comptes rendus de veille ? »), c'est alors des types
déclarés par le coffre qu'il faudrait instruire, avec leur ADR — et c'est le
fourre-tout qu'ADR-0014 a fui.

### Rendre sa charge visible à qui la confie

Ces pistes viennent de la méthode de travail ajoutée le 2026-12-31
(`notes/methode-de-travail.md`, `docs/methode.html`). Elles répondent à une
question qu'on se pose quand on subit les demandes : « qu'est-ce que j'ai fait,
pour qui, et qu'est-ce qui attend une décision ? ».

- **Un récapitulatif de la semaine, prêt à envoyer** : actions fermées,
  décisions prises, actions en attente. Il s'appuierait sur l'export existant
  (PDF, Word).
- **« Demandé par » sur une action** : savoir qui a demandé quoi, et donc à qui
  revient l'arbitrage. Un indicateur suivrait, celui des actions par demandeur.
- **Une étape « réunions sans action » dans la Revue** : une réunion récurrente
  qui ne produit rien doit être supprimée ou remplacée par un message.
- **Un critère de fin sur un sujet** : l'écrire à l'ouverture, pour savoir
  quand le clore.
- **Un statut tricolore calculé par sujet** (rouge, orange, vert), pour le
  point hebdomadaire : échéance proche, actions en retard, attentes qui
  s'éternisent. Calculé à partir des champs existants, sans saisie de plus. Les
  seuils restent à cadrer.
- **Un registre RAID sans nouveau type** : risques et hypothèses en notes
  étiquetées, rattachées au sujet, et une vue qui les rassemble avec les
  actions en attente et les points ouverts. Un type `risque` irait contre les
  six types fermés de la vision.
- **Faire arriver la méthode dans les coffres existants** : la note et le
  modèle de compte rendu ne sont déposés qu'à la création d'un coffre, et le
  coffre de démarrage du plugin (`obsidian/coffre-demarrage/`) ne les contient
  pas encore.

---

## Ouvert, dans l'application

Repris de la version du 2026-12-30 matin, qui les détaille.

- **Modifier une cellule sans quitter l'Aperçu.** La cellule y est un `<pre>`
  en lecture seule ; `@output` sait déjà réinjecter à un décalage absolu, un
  petit CodeMirror en place réutiliserait ce chemin.
- **Deux notes côte à côte**, en deux panneaux ayant chacun ses onglets. À
  trancher avant d'écrire : deux panneaux sur la même note, donc deux
  brouillons sur un fichier — on l'interdit, ou on partage le brouillon.
- **Une mise en page à la Trilium** : `==surligné==` et KaTeX, faciles en
  Aperçu, dont le vrai coût est de survivre à l'aller-retour Milkdown ; et
  `vue: cartes` (plus haut).
- **Pliage des sections en mode Édition** : un décorateur ProseMirror par
  titre et un état de pliage.
- **Glisser-déposer dans le kanban** : une cible par colonne et l'écriture du
  champ ; le cas du champ qui n'est pas une liste fermée est à cadrer.
- **Les libellés du schéma de réglages** pointent encore vers le catalogue du
  noyau (ADR-0017).
- **Les commandes de la palette** : celles que déclarent les fonctionnalités
  existent ; reste à y amener ce que la barre latérale et les menus portent.

---

## Écarté, et pourquoi

Ces points ont été instruits et refusés. Les rouvrir demande un fait nouveau.
Pour le plugin, les plugins Obsidian écartés sont dans le tableau d'ADR-0018.

| Sujet | Raison |
|---|---|
| **Greffons tiers** | Une API stable et versionnée, un bac à sable, une politique de confiance : un autre produit, que rien n'exige (ADR-0017). |
| **Excalidraw intégré** | React uniquement : l'embarquer rendrait l'application bi-framework (ADR-0007). Les schémas s'ouvrent dans leur application native. |
| **Notifications système** | Une application fermée ne notifie rien, et ouverte, le résumé du jour est sous les yeux. Il faudrait un agent de fond permanent — un autre produit (ADR-0011). |
| **OAuth Google / Microsoft** | Un secret client ne reste pas secret dans un outil local, et Microsoft professionnel exige un administrateur. L'abonnement iCal donne l'essentiel. |
| **`sqlite-vec`** | `plugin-sql` n'expose pas le chargement d'extensions, et l'utiliser imposerait du Rust (ADR-0005). Un cosinus en TypeScript suffit à l'échelle d'un coffre personnel. |
| **ffmpeg** | Le décodage audio se fait sans lui (ADR-0008). |
| **Mode web** | Ni document natif, ni son système, ni coffre lu directement (ADR-0002). |

---

## Avant toute ouverture au public — fait le 2026-12-30

La condition posée le 28/10 est remplie : plus aucun nom de client, ni dans
l'arbre ni dans l'historique.

- **Arbre** : les noms de client et le dossier d'exemple qui les suivait sont
  remplacés par des noms inventés (`ORS`, `nova`, `crm`), tests compris ;
  `Cargo.toml` ne porte plus le nom d'utilisateur de la machine.
- **Historique** : réécrit avec `git filter-repo` (mêmes remplacements dans
  les fichiers et les messages, prénom des données de test anonymisé, lignes
  de co-auteur retirées). Les identités d'auteur étaient déjà ramenées sur
  l'adresse GitHub anonyme.
- **Dépôt** : à la publication, le dépôt privé est supprimé et un dépôt
  neuf est poussé, pour que les anciens objets ne restent pas joignables par leur SHA.
- **Licence** : MIT. Les dépendances livrées sont sous licences permissives,
  plus quelques MPL-2.0 et EPL-2.0, qui ne portent que sur leurs propres
  fichiers.

Le filet évoqué alors (crochets `pre-commit` et `commit-msg`) n'est pas posé :
une relecture avant chaque publication reste la règle. **Aucun nom de client
ne doit revenir**, ni dans un fichier ni dans un message de commit.

---

## Dettes à surveiller

- **Les notes d'exemple de l'adaptateur factice mêlent deux vocabulaires.**
  Le passage du code en anglais (2026-10-21) y a laissé des clés anglaises
  (`title:`, `status:`, `type: meeting`) à côté des françaises, et des chemins
  `projects/` (rectifiés en `projets/` le 2026-12-31). Elles passent parce
  qu'une clé inconnue garde son nom, mais elles ne montrent pas le format réel.

- **Le marqueur d'un encadré reste visible en mode Édition.** L'aperçu le
  masque et colore le cadre ; Milkdown affiche `[!attention]` comme le texte
  qu'il est. Le masquer demande un décorateur ProseMirror.
- **`preserverEncadres` est un correctif de chaîne**, appliqué à la sortie de
  l'éditeur et non dans l'arbre. Il disparaîtra le jour où remark cessera
  d'échapper un `[` en tête de citation.
- **L'index n'a pas de transactions, et ne peut pas en avoir.**
  `tauri-plugin-sql` prend une connexion dans un bac de dix à chaque requête :
  un `BEGIN` et son `COMMIT` ne tombent pas forcément sur la même. ADR-0001 rend
  la chose tenable : l'index se reconstruit depuis le coffre.
- **Les tests d'adaptateurs ne modèlent pas ce qui casse.** Celui de
  `SqliteIndex` pilote une connexion `node:sqlite`, le vrai greffon dix ; seule
  l'application compilée voit la différence.
- **Hôtes de calendrier énumérés.** Seuls Google et Outlook sont autorisés dans
  les capacités Tauri ; un autre fournisseur demande une recompilation. C'est
  le prix assumé pour qu'une dépendance compromise ne puisse pas exfiltrer la
  clé d'API.
- **Peu de tests d'interface.** Depuis le 2026-12-30, Playwright couvre les
  parcours principaux de l'application (`app/e2e/`) ; les vues du plugin ne sont
  montées par aucun test, et l'apparence ne se vérifie qu'à l'écran.
- **Transcriptions et exécutions sérialisées.** Le chemin de l'exécutable étant
  figé pour verrouiller les arguments, deux opérations ne tournent pas en
  parallèle. Acceptable en mono-utilisateur.
- **Un `.drawio` ou `.excalidraw` ne se prévisualise pas.** Convention : garder
  la source à côté de son export, afficher l'export, ouvrir la source dans son
  application native.
- **Biome lit les gabarits Vue en mode expérimental**
  (`html.experimentalFullSupportEnabled`) : une montée de version de Biome peut
  changer formatage et diagnostics. Et une correction scriptée sur un `.vue`
  n'est validée ni par les tests ni par `vue-tsc` : seul `pnpm build`
  l'attrape.
