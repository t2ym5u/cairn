# ROADMAP

Ce qui vient, ce qui est écarté, et pourquoi. Les décisions déjà prises vivent
dans `ADR/` — ce document ne recense que ce qui reste ouvert.

**Le cap est celui d'ADR-0018 : Cairn est un plugin Obsidian** (`obsidian/`),
avec les vues natives de Bases et TaskNotes. L'application Tauri (`app/`) reste
utilisable sur le même coffre, mais elle est en fin de vie : on n'y ajoute plus
rien. Réécrit le 2026-12-30 en conséquence ; la version précédente, centrée sur
l'application, se lit dans l'historique Git (`git show 1eaa6f8:ROADMAP.md`).

Une question peut renverser ce cap : faire de l'application la base d'un outil
à sa marque, qui accueillerait aussi Gantt Live, Architexte et un panneau
Archipel. Elle attend une décision (`docs/TO_DECIDE.md`) ; voir « Suspendu à
l'ADR-0019 » plus bas.

---

## Le critère

**Une évolution doit répondre à une question qu'on se pose devant ses notes.**
« À faire maintenant » en est une. Un nouveau type de bloc, rarement.

Le pari du produit est que la structure soit portée par le modèle de données.
Plusieurs séances de suite ont autrefois porté sur l'éditeur de l'application —
encadrés, pliage, poignées, tableaux — et c'était devenir un meilleur Obsidian.
Le passage au plugin règle cette dérive en la rendant impossible : l'éditeur
est celui d'Obsidian. Le critère reste, pour tout le reste.

---

## Prochain : finir la bascule d'ADR-0018

| Étape du plan | État |
|---|---|
| 1. Prototype de la boucle réunion de bout en bout | fait — enregistrer, transcrire, extraire, relire, voir les actions dans TaskNotes |
| 2. Valider la correspondance des champs TaskNotes **sur le coffre réel** | **à faire** — rien ne dit qu'elle ait été éprouvée hors du coffre de démarrage |
| 3. Tableau de bord et revue en vues de Bases | fait |
| 4. Porter le reste module par module | fait pour ce qui devait l'être, voir `obsidian/README.md` |
| 5. Retirer l'application | **bloqué** — voir ci-dessous |

### Le plugin dépend de l'application

Le plugin lit le domaine directement dans `app/src` (`obsidian/src/core.ts`) et
ses paquets dans `app/node_modules`. Retirer l'application, c'est d'abord sortir
ce code commun — domaine, `features/api.ts`, les fonctionnalités portées — dans
un paquet partagé, avec ses tests. C'est un déménagement, pas une réécriture,
mais il touche à toutes les importations du plugin.

Tant que ce n'est pas fait, l'installation demande aussi `pnpm install` dans
`app/`, ce que la page publique dit.

### Un écart entre les deux formes

L'application lit `projet` comme un chemin ; le plugin et TaskNotes l'écrivent
comme un lien (`projet: ["[[refonte]]"]`). Un même coffre utilisé par les deux
finit par diverger. Ce n'est pas corrigé côté application, en fin de vie : c'est
une raison de plus pour ne pas faire durer la cohabitation.

### À revérifier (ADR-0018)

- un crochet avant écriture dans l'API d'Obsidian rendrait le refus ferme
  possible — à regarder à chaque version majeure ;
- la licence d'Obsidian ;
- la santé de TaskNotes (commits, mainteneurs) ;
- l'offre de plugins de réunion : si l'un d'eux couvre un jour whisper.cpp
  local, diarisation et extraction, notre module devient à supprimer.

### Venu de la publication du 2026-12-30

- **Recette de l'installation sur une machine vierge** : la page publique et
  `obsidian/README.md` décrivent le chemin `git clone` → `pnpm install` →
  `pnpm install-vault`, que personne n'a encore suivi depuis un clone neuf.
- **Deux erreurs de format Biome**, antérieures à la publication :
  `features/extraction/domain/entities.ts` et
  `features/transcription/domain/diarization.test.ts`.
- **La boutique communautaire d'Obsidian**, peut-être : ce que sa revue exige
  d'un plugin qui lance des processus (Deno, whisper.cpp) est à vérifier avant
  d'y penser.

---

## Ouvert, et toujours valable avec le plugin

| Évolution | Question à laquelle elle répond | Coût |
|---|---|---|
| Le manque visible sur la note | « que manque-t-il à cette action ? » | faible à moyen |
| Vues `hub` : `cartes`, `tendance`, `matrice` | « où en est chaque domaine ? », « ça monte ou ça baisse ? » | moyen chacune |
| Expressions en ligne | « combien reste-t-il ? », au fil d'une phrase | à instruire |
| Gabarits de liens (`jira: ORS-128`) | « le ticket de ce sujet » sans recopier l'adresse | moyen |
| Liens morts sur tout le coffre | « qu'est-ce qui pointe dans le vide ? » | faible à moyen |
| Un septième type fermé, `document` | « où est la documentation de l'application X ? » | une journée, si besoin |

### Le manque visible sur la note

Repéré au panorama d'ADR-0016, chez Anytype : une note montre d'abord les
quelques champs qui définissent son type, et **un champ vide reste visible
comme une place à remplir** au lieu de disparaître.

C'est le point qui sert le pari du produit. « Actions sans échéance » est un
indicateur du tableau de bord et une étape de la revue, mais l'action
elle-même ne dit rien de ce qui lui manque. Le manque doit se voir là où il se
corrige, pas seulement là où il se compte.

Avec le plugin, le panneau des propriétés appartient à Obsidian : la forme est
à trouver — un bandeau en tête de note, un signal dans la barre d'état. Ce que
ça ne veut **pas** dire : des types déclarés par l'utilisateur (ADR-0014).

### Autres vues de bloc `hub`

Le bloc rend `table`, `liste`, `compteur`, `barres`, `kanban`, `calendrier`,
`chronologie` et `gantt`, dans le plugin comme dans l'application.

| Vue | Ce qu'elle montre | Coût |
|---|---|---|
| `cartes` | une carte par note : titre, début du corps, en grille | moyen |
| `tendance` | un compteur dans le temps, par semaine | moyen — agréger sur une date, pas seulement grouper |
| `matrice` | deux champs croisés : domaine × statut | moyen — `agreger` ne groupe que sur un champ |
| `jauge` | un ratio : actions terminées sur total | très faible, mais `compteur` et `barres` couvrent presque tout |
| `graphe` | les notes et leurs liens | non — Obsidian le fait déjà |

Une vue n'a d'intérêt que si elle répond à une question qu'on se pose. Et
chaque vue est une dette d'affichage : elles partagent la requête, pas le
rendu. Avant d'en ajouter une, se demander si une vue de Bases ne la donne pas
déjà.

### Des expressions en ligne, à la manière de SilverBullet

Un bloc `hub` `vue: compteur` occupe un paragraphe pour afficher un nombre ;
une note de sujet voudrait écrire « il reste 4 actions ouvertes, dont 1 en
retard ». Obsidian n'a rien de natif pour ça.

La forme qui tiendrait les règles existantes :

- le critère reste un **`Criterion`**, jamais du code ni du SQL (ADR-0006) —
  une expression en ligne est un `compteur` sans cadre, pas un langage ;
- **le fichier brut doit rester lisible** : la syntaxe retenue doit se dégrader
  en texte compréhensible, pas en ponctuation cassée. C'est la première
  contrainte à instruire.

SilverBullet sert aussi de point de comparaison pour le plafond de
`Criterion` : au-delà, ADR-0006 prévoit une cellule TypeScript, et SilverBullet
montre une voie intermédiaire. À regarder le jour où une demande bute sur
`Criterion` sans justifier une cellule, pas avant.

### Cairn comme point d'entrée vers les applications dédiées

`liens:` existe : une table libellé → adresse ou chemin sur toute note. Dans
Obsidian, c'est du frontmatter, donc Bases le lit déjà — « les sujets sans
tableau de bord » se demande à une base, sans l'index que l'application aurait
dû faire évoluer.

Ce qui reste : **les gabarits.** Le jour où il y a quarante notes, on ne
recopie pas `https://jira.example.com/browse/` quarante fois ; on écrit
`jira: ORS-128` et un gabarit réglé une fois fait le reste. Il faut une syntaxe
et un endroit pour la régler — les réglages du plugin.

**Ce qu'il ne faut pas faire : afficher ces applications dans Cairn.** Ni
iframe, ni client Jira maison. Le point d'entrée *lance* ; il n'absorbe pas.

### Liens morts sur tout le coffre

Le linteur de notes de l'application (liens morts, titres en double, niveaux
sautés) n'a pas été porté, et il ne regardait que la note ouverte. Un rapport
sur tout le coffre — « 23 liens morts, dont 11 vers la même note disparue » —
est ce qui aurait de la valeur. `liensMorts()` existe dans le domaine, et le
cache de métadonnées d'Obsidian connaît déjà les liens non résolus.

### Autre chose que des sujets

Une documentation d'application est déjà une note rangée dans
`documentation/ors/`, avec `domaine: ors`. Rien à construire.

Si ça ne suffit pas, un compromis tient sans rouvrir ADR-0014 : **un septième
type fermé, `document`**, sans statut, son domaine mis en avant. Six types
fermés ou sept, le modèle refuse toujours. Si une deuxième demande du même
genre arrive (« et les comptes rendus de veille ? »), c'est alors des types
déclarés par le coffre qu'il faudrait instruire, avec leur ADR — et c'est le
fourre-tout qu'ADR-0014 a fui.

---

## Suspendu à l'ADR-0019

Si l'application redevient la base — un outil à sa marque, dont Cairn, Gantt
Live et Architexte seraient des modules, Archipel un panneau qui interroge son
API —, ADR-0018 est remplacé et ce qui suit redevient du travail. Sinon, ces
pistes sont closes. Leur détail est dans l'historique (`git show
1eaa6f8:ROADMAP.md`).

- **Éditeur** : marqueur d'encadré visible en Édition, `preserverEncadres` qui
  est un correctif de chaîne, pliage des sections en Édition, `==surligné==` et
  KaTeX à faire survivre à l'aller-retour Milkdown, modifier une cellule sans
  quitter l'Aperçu.
- **Fenêtre** : deux notes côte à côte, en deux panneaux — à trancher d'abord,
  deux brouillons sur un même fichier.
- **Index SQLite** : la lecture de cinq mille fichiers par `plugin-fs` jamais
  mesurée sur un coffre réel ; pas de transactions possibles avec
  `tauri-plugin-sql` ; les liens absents de l'index.
- **Contrat des fonctionnalités** : les libellés du schéma de réglages pointent
  encore vers le catalogue du noyau.
- **Calendriers** : hôtes énumérés dans les capacités Tauri, un autre
  fournisseur demande une recompilation.
- **Kanban** : glisser-déposer une carte. Avec le plugin, TaskNotes le fait.

Pour la décision elle-même, la base existe déjà : le contrat d'ADR-0017 (blocs
de code, fenêtre, réglages, commandes) est exactement l'emplacement où un
composant Gantt Live ou Architexte viendrait se poser. Le coût est ailleurs :
reprendre la charge de l'éditeur, que l'utilisateur a refusée le 2026-11-02.

---

## Écarté, et pourquoi

Ces points ont été instruits et refusés. Les rouvrir demande un fait nouveau.
Les plugins Obsidian écartés au profit de Cairn ou des fonctions natives sont
dans le tableau d'ADR-0018.

| Sujet | Raison |
|---|---|
| **Greffons tiers** | Une API stable et versionnée, un bac à sable, une politique de confiance : un autre produit, que rien n'exige (ADR-0017). |
| **Excalidraw intégré** | React uniquement (ADR-0007). Les schémas s'ouvrent dans leur application native — et Obsidian a son propre plugin. |
| **Notifications système** | Le résumé du jour est dans la barre d'état ; notifier une application fermée suppose un agent de fond permanent — un autre produit (ADR-0011). |
| **OAuth Google / Microsoft** | Un secret client ne reste pas secret dans un outil local, et Microsoft professionnel exige un administrateur. L'abonnement iCal, par TaskNotes, donne l'essentiel. |
| **`sqlite-vec`** | Inutile : un cosinus en TypeScript suffit à l'échelle d'un coffre personnel (ADR-0005). |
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

- **Pas de tests d'interface.** Le domaine et les adaptateurs sont couverts ;
  les vues du plugin et les composants de l'application ne sont montés par
  aucun test.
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
