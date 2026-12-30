<img src="marque/cairn.svg" width="48" alt="">

# Cairn

Site : <https://t2ym5u.github.io/cairn/> · Licence MIT

Application de bureau **locale et mono-utilisateur** pour suivre ses projets,
ses actions, ses réunions et ses notes — et en sortir des indicateurs.

Un plugin Obsidian ouvre le même coffre avec le même domaine, pour qui préfère
rester dans Obsidian : voir [`obsidian/`](obsidian/README.md). L'application
reste la forme principale (ADR-0019).

> Un cairn est un empilement de pierres qu'on dresse pour baliser un chemin.
> Chaque passant en ajoute une, et l'ensemble sert surtout à ceux qui viendront
> après. C'est ce qu'est une base de connaissances personnelle : on l'empile
> note par note, et elle sert plus tard.

## Le problème

Obsidian devient un fourre-tout. Ce n'est pas une mauvaise utilisation : il est
délibérément non-opinionné, il fournit des fichiers Markdown et des liens, et
attend que l'utilisateur apporte la structure. Les méthodes qu'on empile
par-dessus — PARA, Zettelkasten, LYT — s'effondrent avec le temps parce que
rien ne les fait respecter.

La demande d'indicateurs le prouve : **on ne calcule pas un avancement à partir
de texte libre.** Il faut des entités typées avec des champs obligatoires.

> Le parti pris du produit : la structure est portée par le modèle de données,
> pas par la discipline de l'utilisateur.

## Le coffre reste à toi

La vérité est un dossier de fichiers **Markdown avec frontmatter YAML**.
SQLite ne sert que d'index, reconstructible à tout moment.

- Obsidian continue d'ouvrir le coffre. Pas de migration, pas de verrouillage.
- Si l'application est abandonnée, les notes survivent intactes.
- Tout est versionnable en Git.

---

## Démarrer

Sur macOS (Apple Silicon ou Intel), par Homebrew :

```bash
brew install --cask t2ym5u/cairn/cairn
```

Cairn n'est pas signé par Apple (il faudrait un compte Apple Developer) :
macOS le bloque au premier lancement. Pour l'autoriser : Réglages Système →
Confidentialité et sécurité → « Ouvrir quand même », ou
`xattr -dr com.apple.quarantine /Applications/Cairn.app`.

Depuis les sources :

```bash
cd app
pnpm install
pnpm dev          # interface seule, navigateur, jeu de notes d'exemple
pnpm tauri dev    # application native
pnpm test         # les tests du domaine et des adaptateurs
```

`pnpm dev` ne demande **ni Rust ni compilation** : hors contexte Tauri,
l'application retombe sur un adaptateur factice amorcé avec des notes
d'exemple. C'est le bénéfice de la couche de ports.

### Prérequis

| Pour | Outil | Sans lui |
|---|---|---|
| Compiler | Rust (`rustup`) | — (aucun Rust à écrire, voir ADR-0005) |
| Cellules de code | **Deno** sur le PATH | message explicite |
| Transcription | **whisper.cpp** (`brew install whisper.cpp`) + un modèle ggml | message explicite |
| Intervenants | **sherpa-onnx** + deux modèles ONNX | la case reste masquée |
| Son d'une visio | **BlackHole** + périphérique agrégé | le micro seul fonctionne |
| Extraction | **Ollama** lancé, ou une clé d'API dans le Trousseau | le panneau le dit |

Clé d'API, à créer une fois :

```bash
security add-generic-password -s personal-hub -a anthropic -w <clé>
```

Modèle de transcription : `~/.cache/whisper/ggml-tiny.bin` par défaut. Pour du
français réel, préférer `ggml-large-v3-turbo` (~1,6 Go) et indiquer son chemin
dans les réglages.

---

## Fonctionnalités

### Premier démarrage

Sans coffre défini, Cairn affiche un **écran d'accueil**, pas une erreur. Deux
chemins : ouvrir un coffre existant — un coffre Obsidian, ou n'importe quel
dossier de notes — ou en créer un dans un dossier vide.

À la création, Cairn dépose deux modèles et une note d'exemple. **Aucun projet
ni action inventés** : peupler un coffre de fausses données corromprait les
indicateurs mêmes que l'application existe pour rendre fiables. Un dossier qui
contient déjà des notes est ouvert tel quel, sans rien y ajouter.

### Travailler sur tes notes, pas sur une copie

Cairn écrit dans ton coffre : le frontmatter que tu édites, les liens entrants
d'une note que tu déplaces, les notes portant un tag que tu fusionnes. L'écran
d'accueil le dit avant d'y toucher.

C'est délibéré. **Une copie, ce sont deux vérités qui divergent** : tu édites
dans Obsidian, la copie vieillit ; tu édites dans Cairn, Obsidian ne voit rien.
Les indicateurs porteraient alors sur un instantané périmé — exactement ce que
le produit cherche à éviter.

Le filet de sécurité n'est donc pas une copie, c'est **Git**. Garde ton coffre
versionné : c'est ce qui rend chaque opération réversible, avec un historique.
Si tu veux essayer sans risque, duplique ton coffre **une fois, à la main**, et
pointe Cairn sur la copie — une décision ponctuelle que tu contrôles, pas une
divergence permanente.

### Langue

Français ou anglais, au choix ou selon le système. **L'interface se traduit, le
format de tes notes non** : les clés de frontmatter (`titre`, `statut`,
`domaine`), les valeurs de champs et la grammaire des blocs `hub` restent
identiques dans les deux langues. Elles sont écrites dans tes fichiers et lues
par Obsidian — les traduire rendrait ton coffre non portable.

Autrement dit : un coffre écrit en français s'ouvre dans une interface
anglaise, et l'inverse.

### Notes et édition

- **Trois modes** : *Aperçu* (rendu, blocs de requête exécutés), *Édition*
  (éditeur par blocs façon Notion, menu `/`), *Source* (Markdown brut).
- **Menu `/`** : titres, listes, cases à cocher, citation, séparateur, tableau,
  **encadrés**, blocs de requête, cellules exécutables, diagrammes, et **tes
  propres modèles de blocs**.
- **Poignées de bloc** : le `⠿` déplace, le **`+` demande quoi insérer** — il
  ouvre le même menu que `/`, parce qu'une ligne vide de plus, la touche Entrée
  la donne déjà.
- **Cases à cocher cliquables** dans l'aperçu comme en édition : cocher écrit
  dans la note.
- **Wikilinks** `[[…]]` cliquables, avec **rétroliens** sous chaque note.
- **Onglets multiples**, panneau latéral pliable (`⌘\`), bouton ◎ pour révéler
  la note courante dans l'arborescence.
- **Renommer, déplacer, supprimer** — un déplacement **réécrit tous les liens
  qui visent la note**.
- **Images et pièces jointes** par glisser-déposer ou collage : le fichier
  entre dans le coffre, le lien reste relatif — et elles s'affichent dans
  l'aperçu **comme dans l'éditeur par blocs**.
- **Plier et déplier par section** dans l'aperçu : plier un titre emporte ses
  sous-titres, et un bouton plie toute la note d'un coup.

### Encadrés

Un encadré est une **citation** dont la première ligne porte un marqueur :

```markdown
> [!attention]
> Enregistrer une réunion suppose l'accord des participants.
```

C'est la convention d'Obsidian, délibérément : Obsidian les rend nativement, et
un coffre ouvert ailleurs y lit une citation ordinaire plutôt qu'un bloc cassé.

Types livrés, en français comme en anglais : `note`, `info`, `astuce`/`tip`,
`réussite`/`success`, `attention`/`warning`, `danger`/`erreur`, `question`,
`citation`. Les réglages permettent d'**en ajouter** — couleur et icône — ou
d'en **redéfinir** un en reprenant son nom. Un type inconnu garde le cadre
générique au lieu de disparaître : la note t'appartient.

### Structure

Six entités typées, chacune un fichier Markdown à frontmatter contraint :

| Entité | Champs structurants |
|---|---|
| `Projet` | statut, **début**, échéance, **jalons éditables**, dépôt de code |
| `Action` | projet, statut, **début**, échéance, origine, réunion, **en attente de**, **récurrence** |
| `Réunion` | date, participants, projets, audio, transcription, **récurrence** |
| `Décision` | date, projet, contexte, choix, conséquences |
| `Note` | libre, rattachable à un projet |
| `Personne` | courriel |

- **Propriétés éditables** par contrôles typés : statut en liste fermée, dates
  en sélecteur, projet et participants en références vers de vraies entités.
- **Nouvelle note typée** : le type choisi détermine le dossier et pré-remplit
  les champs obligatoires.
- **Dossiers libres**, créés à la volée.
- **Modèles** rangés dans `_modeles/`, avec variables `{{date}}`, `{{heure}}`,
  `{{titre}}`.
- **Contexte** : une dimension transversale (`interne`, `client-acme`, `dev`)
  avec un filtre global. Elle sépare sans cloisonner — « tous contextes » reste
  disponible, ce que des coffres séparés ne permettent jamais.
- **Coffres multiples** pour les frontières réelles uniquement, chacun avec son
  index. L'application rappelle au changement que **les indicateurs portent sur
  le coffre ouvert**.

### « En attente de quelqu'un »

Le statut qui décide si le système survit au contact du réel. Une action
bloquée sur un tiers ressemblait exactement à une action qu'on peut démarrer —
et c'est ainsi qu'une liste se remplit de choses qu'on ne peut pas faire,
qu'on arrête de la consulter, et que le coffre redevient un fourre-tout.

Une action en attente reste **ouverte** : elle n'est pas réglée, elle n'est
simplement pas de ton ressort aujourd'hui. Le tableau de bord ouvre donc sur
**« à faire maintenant »** — actions prêtes, dans un projet vivant — et groupe
les attentes **par personne**, parce que la question qu'on se pose devant
cette liste est « qui dois-je relancer ».

### Récurrence

Un point hebdomadaire est **une** note, pas cinquante-deux. La régler la
déplace à sa date suivante ; l'occurrence suivante n'existe qu'une fois la
précédente réglée. Créer les notes d'avance remplirait le coffre de comptes
rendus de réunions qui n'ont pas eu lieu, et tous les indicateurs avec.

Le coût est assumé : pas d'historique des occurrences passées. Qui en veut un
écrit un compte rendu, ce à quoi servent les comptes rendus.

### Entretien du coffre

Des propositions, jamais des gestes faits tout seuls.

**Archiver est un déplacement**, pas un drapeau : la note va sous `archive/`,
Obsidian la voit toujours, Git la suit toujours, et ses liens entrants sont
réécrits. Seuls projets et actions **réglés et sans modification depuis
longtemps** sont proposés — une décision reste utile bien après le projet
qu'elle a tranché. Et le travail vivant rattaché à ce qui part est **montré**,
jamais emporté en silence.

**Les pièces jointes orphelines sont listées, pas supprimées.** Un fichier peut
être cité hors du coffre, ou gardé exprès — et une pièce jointe supprimée par
erreur ne se retrouve pas depuis la note qui ne la mentionne plus.

**Les tags et les domaines s'entretiennent ici aussi.** Renommer un tag partout,
fusionner deux domaines, répartir un domaine en trois : ce sont des réécritures
sur tout le coffre, du même ordre que l'archivage. Les deux panneaux pendaient à
la barre d'outils, entre « Nouvelle note » et l'enregistreur — un registre qui
n'est pas le leur.

### Annuler

Git reste le filet pour tout ce qui est ancien. Mais revenir sur un commit
suppose de quitter l'application en plein travail, ce que personne ne fait :
l'erreur qu'on vient de commettre s'annule donc **ici**, depuis le journal.

L'annulation refuse si le coffre a changé depuis — une note a repris l'ancien
nom, la note renommée a disparu, l'extraction a déjà été retravaillée. Une
annulation qui détruit est pire que pas d'annulation.

### Vues

- **Tableau de bord** — indicateurs, précédés du **résumé du jour**.
- **Agenda** — actions ouvertes et réunions par tranche (en retard,
  aujourd'hui, cette semaine, plus tard), **calendriers Google et Outlook
  fondus dedans**.
- **Gantt** — projets en barres, actions en sous-lignes, jalons en losanges.
  Trois échelles (1, 3 ou 6 mois), avancement en surimpression, repère du jour.
  Une entité sans date de début s'affiche en jalon à son échéance plutôt que
  d'être masquée.
- **Décisions** — journal chronologique, filtrable par projet.
- **Diagrammes** — clôtures ` ```mermaid ` rendues dans l'aperçu, aux couleurs
  du thème. Obsidian les rend aussi.
- **Recherche** — plein texte sur titre, contenu **et tags**, extraits
  surlignés, filtres par type, tag, projet et dates.

Trois indicateurs visent directement l'éparpillement : **actions sans
échéance**, **projets sans activité depuis N jours**, **notes rattachées à
rien**.

### La barre du haut

Trois zones, et une règle pour chacune : à gauche ce qui déplace — précédent,
suivant, le panneau latéral, « révéler la note », « Aller à » ; au milieu où
l'on est — le coffre ouvert et le filtre par domaine ; à droite ce qu'on fait —
nouvelle note, enregistrement, réglages.

Deux choses n'y figurent que lorsqu'elles disent quelque chose : le chemin du
coffre, quand aucun sélecteur ne porte déjà son nom, et la pastille
« adaptateur factice », qui signale qu'aucun coffre réel n'est ouvert et que
rien n'est écrit sur le disque.

Les panneaux qui en pendent — nouvelle note, coffres, enregistrement — se
ferment par Échap ou par un clic à côté, comme « Aller à ».

### Réunions

- **Enregistrement** micro et son système, mixés en un seul flux.
- **Transcription** locale par whisper.cpp, avancement en direct.
- **Intervenants** (optionnel) : chaque passage attribué à une voix par
  sherpa-onnx, puis regroupé en paragraphes lisibles. L'attribution se fait au
  recouvrement majoritaire — un passage à cheval sur une prise de parole
  revient à qui en tient la plus grosse part. Une diarisation qui échoue ne
  coûte pas la transcription qui a réussi.
- **Extraction** des actions et décisions, au choix par Ollama (local) ou
  l'API Claude. Les propositions sont **relues avant création**, puis
  deviennent de vraies entités : elles pointent vers la réunion, héritent de
  son projet et **entrent dans les indicateurs**. Rejouer une extraction marque
  ce qui existe déjà au lieu de le dupliquer.

### Réglages

Une **page**, pas une fenêtre modale : on garde les réglages ouverts à côté de
la note qu'on règle, au lieu de tout refermer pour vérifier l'effet d'un
changement. Chaque fonctionnalité est un bloc **replié par défaut**, avec son
libellé, sa bascule, les permissions qu'elle exige et ses réglages propres —
tous déclarés par la fonctionnalité elle-même, pas écrits dans la page.

En tête de page, la version installée et un lien vers les **Nouveautés**.

### Formatage et relecture des notes

À l'enregistrement, Cairn **normalise** le Markdown de la note : puces unifiées
sur `-`, espaces de fin retirés, lignes vides réduites, titres aérés, un seul
saut de ligne final. Chaque règle se coupe séparément.

Trois garanties rendent cette réécriture acceptable :

- **Rien n'est touché dans une clôture de code ni dans le frontmatter.** Une
  espace de fin de ligne y est parfois voulue, et l'indentation du YAML porte
  du sens.
- **Les règles convergent** : un second passage ne change rien. Un formatage
  qui ne converge pas réécrirait la note à chaque enregistrement et polluerait
  l'historique Git pour rien.
- **Les constructions du produit survivent** — wikilinks, encadrés, tâches,
  blocs de requête. C'est la raison pour laquelle ce n'est pas Prettier :
  son analyseur Markdown échapperait `[[lien]]` et `[!note]`.

En plus, Cairn **signale sans corriger** : liens vers une note qui n'existe
pas, titres en double (deux ancres identiques), niveaux de titre sautés, cases
à cocher sans texte. La liste reste pliée sous la note. Rien n'est corrigé
automatiquement : un lien mort veut souvent dire « cette note reste à écrire »,
et un outil qui trancherait seul se tromperait une fois sur deux.

### Journal des opérations

Git rend réversible ce que Cairn écrit dans ton coffre, mais ne dit pas
**quelle action** a produit un diff : un renommage ayant réécrit quarante
fichiers y ressemble à quarante modifications sans rapport.

Le journal consigne donc ce qui **déborde de la note que tu éditais** —
renommages et déplacements avec le nombre de liens réécrits, fusions et
suppressions de tags, créations en lot par extraction. Il se lit dans les
réglages, vit hors du coffre et n'est pas versionné : un enregistrement *sur*
tes notes n'est pas une note.

### Blocs de requête

Dans n'importe quelle note :

````markdown
```hub
titre: Actions encore ouvertes
vue: table
types: [action]
statuts: [a-faire, en-cours]
trier: [{champ: echeance, sens: asc}]
```
````

Les clés de filtre sont `texte`, `contexte`, `types`, `projet`, `statuts`,
`tags`, `depuis`, `jusqu`, `trier` et `limite`. `contexte` lit le `domaine:`
d'une note, ce qui permet d'écrire un tableau de bord par application :

````markdown
```hub
titre: Documentation ORS
vue: liste
contexte: ors
```
````

Une clé inconnue affiche une erreur dans la note plutôt que de produire un
résultat faux. `vue` vaut :

| `vue` | Ce que ça dessine |
|---|---|
| `table` | Un tableau ; `colonnes` choisit les champs |
| `liste` | Les titres, rien d'autre |
| `compteur` | Un nombre |
| `barres` | Une barre par groupe ; exige `grouperPar` |
| `gantt` | Le diagramme de Gantt, sur la requête du bloc |
| `calendrier` | Le mois en cours, chaque entité posée sur sa date |
| `kanban` | Une colonne par valeur ; `colonnesPar` choisit le champ (statut par défaut) |
| `chronologie` | Groupé par mois, du plus récent au plus ancien |

Les quatre dernières travaillent sur la requête du bloc : la note d'un projet
porte ainsi le planning, le calendrier ou le tableau de son **propre** sujet,
au lieu d'envoyer le lecteur vers une vue globale qu'il devra refiltrer.

```hub
titre: Le mois du projet
vue: calendrier
types: [action, reunion]
projet: projets/refonte
```

```hub
titre: Où en sont les actions
vue: kanban
colonnesPar: statut
types: [action]
```

Ce qu'une vue ne montre pas est volontaire : le calendrier et la chronologie
écartent ce qui n'a pas de date — une entrée sans date n'a pas de place sur un
axe de temps, et la mettre au bout suggérerait qu'elle en a une. Le kanban, lui,
garde une colonne « sans valeur » : perdre une action parce qu'elle n'a pas de
statut serait pire.

### Cellules de code

````markdown
```ts run
/* hub
ouvertes: { types: [action], statuts: [a-faire] }
*/
console.log(`${hub.ouvertes.length} actions ouvertes`)
```
````

Exécutées par Deno, **sans accès au réseau ni au disque**. La sortie est
réécrite dans la note sous ` ```sortie `.

**Des variables, deux portées.** Une cellule tourne dans un processus neuf :
tout ce sur quoi elle travaille doit lui être remis d'avance. Elle reçoit donc
une constante `vars`, alimentée par :

- les **variables du coffre**, dans les réglages — hors de Git ;
- les **variables de la note**, dans son frontmatter — elles l'emportent.

```yaml
---
type: note
variables:
  env: staging
  base: https://api.exemple.test
---
```

```ts run
console.log(`${vars.env} → ${vars.base}`)
```

**Ce n'est pas une cachette.** Les variables d'une note sont dans un fichier
Markdown, habituellement sous Git ; celles du coffre sont hors de Git mais en
clair. Un vrai secret va au Trousseau, comme la clé d'API.

### Capture rapide

`⌘⇧Espace` ouvre une fenêtre minimale depuis n'importe où. Entrée capture,
Échap annule. La note atterrit dans `inbox/` avec le tag `capture` — donc dans
l'indicateur « notes orphelines », ce qui est voulu : une capture est une chose
à trier.

### Calendriers

Abonnement à l'**URL iCal secrète** d'un calendrier Google ou Outlook, en
lecture seule. Aucun OAuth, aucune inscription d'application, **aucun
consentement d'administrateur** — c'est le mur sur lequel butait l'accès à
Teams. Plusieurs calendriers, activables séparément, dans les réglages.

### Apparence et préférences

Thème clair / sombre / système / **personnalisé** (palette jeton par jeton sur
une base claire ou sombre), couleur d'accent, **taille du texte des notes**
— elle ne redimensionne que les notes, jamais les menus —, largeur des notes
(`full` disponible), polices par rôle, langue de l'interface, et préférences
par fonctionnalité (modèles, moteur d'extraction, éditeur de code, seuils).

---

## Raccourcis

| Raccourci | Effet |
|---|---|
| `⌘⇧Espace` | capture rapide (global) |
| `⌘\` | plier / déplier le panneau latéral |
| `⌘K` `⌘O` | « Aller à » — une note ; tapez `>` pour une commande |
| `⇧⌘P` | « Aller à », directement sur les commandes |
| `⌘[` `⌘]` · `⌘←` `⌘→` | précédent, suivant — **sauf en train d'écrire** |
| `/` | menu d'insertion, dans l'éditeur par blocs |
| `⌥↑` `⌥↓` | déplacer la ligne (Source) ou le bloc (Édition) |
| `⇧⌥↑` `⇧⌥↓` | dupliquer |
| `⌘⇧K` | supprimer la ligne ou le bloc |
| `⌘D` `⌘L` `⌘/` `⌘F` | occurrence suivante, ligne, commenter, rechercher (Source) |

Les quatre touches de navigation sont **partagées** : `⌘[` et `⌘]` sortent et
rentrent un élément de liste dans l'éditeur par blocs, indentent dans l'éditeur
de source, et `⌘←` `⌘→` sont celles du système pour aller au début et à la fin
de la ligne. Le curseur dans un champ ou une note, elles appartiennent à
l'éditeur ; partout ailleurs, à la fenêtre. `⌘\`, `⌘K`, `⌘O` et `⇧⌘P`, que
personne d'autre ne réclame, marchent partout.

---

## Structure du coffre

```
coffre/
├── .gitignore        complété automatiquement (_audio/, .DS_Store)
├── projets/  actions/  reunions/  decisions/  notes/  personnes/
├── _modeles/         modèles de notes et blocs
├── _fichiers/        images et pièces jointes
├── _audio/           enregistrements — hors Git
└── inbox/            captures rapides, à trier
```

Les dossiers par défaut sont une convention, pas une contrainte : une note peut
vivre où tu veux.

---

## Versions

Cairn suit [SemVer](https://semver.org/lang/fr/). Le numéro est le même dans
`app/package.json`, `tauri.conf.json` et `Cargo.toml` — un test refuse qu'ils
divergent. Chaque version porte une étiquette Git `vX.Y.Z`.

**`CHANGELOG.md`** dit ce qui change, version par version. C'est aussi le texte
de la fenêtre **Nouveautés** de l'application : elle s'ouvre une fois après
chaque mise à jour, sur les versions sorties depuis la dernière lue, et se
rouvre à tout moment depuis les réglages. Un seul texte, donc le dépôt et
l'application ne peuvent pas se contredire.

En développement, chaque avancée ajoute une entrée sous `[Non publié]` ; la
fenêtre la montre aussi, mais seulement dans une version de développement.
Pour publier :

```bash
cd app
pnpm release patch   # ou minor, major, ou un numéro explicite
```

Le script (`outils/version.mjs`) refuse un arbre de travail modifié, une
section `[Non publié]` vide ou une version déjà étiquetée. Il date la section,
en ouvre une nouvelle au-dessus, aligne les trois numéros, commite et pose
l'étiquette. Il ne pousse rien.

---

## Pour aller plus loin

- `CHANGELOG.md` — ce qui a changé, version par version.
- `CONTRIBUTING.md` — installer, vérifier, conventions, publier.
- `docs/dev/` — vision du produit, architecture, pièges connus.
- `ADR/` — les décisions d'architecture, avec leurs raisons et ce qu'elles
  ferment.
- `ROADMAP.md` — ce qui vient, ce qui est écarté et pourquoi.
