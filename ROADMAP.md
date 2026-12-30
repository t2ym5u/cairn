# ROADMAP

Ce qui vient, ce qui est écarté, et pourquoi. Les décisions déjà prises vivent
dans `ADR/` — ce document ne recense que ce qui reste ouvert.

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

**Ce qui n'est pas mesuré, et ne peut pas l'être d'ici : la lecture des
fichiers.** `lister()` ouvre cinq mille fichiers par `plugin-fs`, et c'est là
que se trouve le vrai coût au démarrage — pas dans SQLite. Il faut pointer
l'application sur un coffre réel pour le savoir.

### La dérive à surveiller

Plusieurs séances de suite ont porté sur l'éditeur — encadrés, pliage,
poignées, tableaux, formatage. C'est du bon travail, mais c'est **devenir un
meilleur Obsidian**, alors que le pari du produit est que la structure soit
portée par le modèle de données. Chaque heure d'éditeur est une heure qui ne
sert pas ce pari.

Le critère pour trancher une évolution : **répond-elle à une question qu'on se
pose devant ses notes ?** « À faire maintenant » en est une. Un nouveau type de
bloc, rarement.

---

## Demandé le 28/10/2026

Huit demandes, plus ce qu'elles ont fait apparaître en chemin. Elles sont
classées ici par ce qu'elles coûtent et par ce qu'elles ouvrent, pas par
l'ordre où elles ont été dites.

**Un préalable, dit une fois.** « La dérive à surveiller » pose le critère :
*répond-elle à une question qu'on se pose devant ses notes ?* Quatre de ces
demandes sont du travail d'éditeur ou de fenêtre — du « devenir un meilleur
Obsidian ». Ce n'est pas une raison de les refuser : une application qu'on
n'a pas envie d'ouvrir ne porte aucune structure. C'est une raison de ne pas
les faire toutes, et de les faire après celles qui ouvrent le modèle.

| Demande | Coût | Verdict |
|---|---|---|
| ~~Une note créée s'ouvre en Édition~~ | très faible | **fait** le 28/10 |
| Autre chose que des sujets | nul à élevé selon l'option | **la plus importante** |
| ~~Variables de note éditables~~ | faible | **fait** le 28/10 |
| ~~Variables partagées entre cellules~~ | moyen | **fait** le 28/10 |
| ~~« Aller à » — une palette~~ | faible | **fait** le 28/10 |
| ~~Navigation par dossier, en arbre~~ | faible | **fait** le 28/10 |
| Point d'entrée vers les applications dédiées | faible à moyen | `liens:` **fait** le 29/10 ; gabarits ouverts |
| ~~`systemDark` à renommer en `system`~~ | faible | **fait** le 28/10 |
| ~~Un panneau de droite~~ | moyen | **fait** le 29/10, sans les propriétés |
| Deux notes côte à côte | moyen | après le panneau de droite |
| ~~Milkdown à jour, et quatre greffons~~ | faible | **fait** le 28/10 ; « tous les greffons », non |
| Une mise en page à la Trilium | élevé | à découper en trois, deux sont faciles |

### « Aller à » : une palette — fait le 28/10

Le bouton de Trilium, le sélecteur rapide d'Obsidian, le ⌘P de VS Code. La
même idée : on tape trois lettres, on arrive. ⌘K ou ⌘O, plus le bouton « ⌕ »
de l'en-tête.

Ce que l'écriture a appris : le classement **est** la fonctionnalité, parce
qu'une sous-suite correspond à beaucoup trop de choses. Deux parcours
gloutons, l'un par la gauche et l'autre par la droite, tous deux notés, le
meilleur gardé — le cas qui l'a imposé est `ors` contre « Refonte ORS », où
le parcours par la gauche prend le `o` de « Refonte » et se disperse. Pas de
recherche exhaustive : plusieurs millions de cases par frappe sur cinq mille
notes, pour un classement indiscernable.

Reste ouvert : **les commandes**. Elles attendent que le registre porte un
emplacement pour elles.

Ce qui existe déjà : la barre latérale a un champ de filtre, et `Recherche`
est une vue complète avec recherche sémantique. Les deux demandent d'aller
quelque part avant de chercher. `IndexPort.chercher` fait déjà le plein texte
en ~11 ms sur 5 000 notes — la vitesse n'est pas le sujet.

Ce qui manque : une fenêtre modale par-dessus tout, ouverte au clavier, qui
filtre sur le titre **et sur le chemin** à mesure qu'on tape, se pilote aux
flèches, ouvre sur Entrée et dans un nouvel onglet sur ⇧Entrée.

Deux décisions à prendre avant d'écrire :

- **approximatif ou non.** `domain/search.ts` fait 831 octets : c'est une
  sous-chaîne. Trilium et VS Code font de l'approximatif — `fmex` trouve
  `formatting-examples`. C'est une trentaine de lignes de domaine pur avec
  ses tests, et c'est ce qui rend la chose utilisable sans finir ses mots.
- **les notes seules, ou les commandes aussi.** La barre latérale a sept
  vues, l'en-tête cinq boutons, le menu d'une note une douzaine d'entrées.
  Une palette qui n'atteint que les notes se fera demander les commandes dans
  le mois. Les déclarer dans le registre des fonctionnalités — qui porte déjà
  libellé, description et permissions — est le même geste que
  `noteContributions` : la palette ne nommerait aucune commande.

Les notes d'abord ; les commandes quand le registre portera un emplacement
« commandes ». Ce serait un quatrième type d'emplacement, et « Isolation des
fonctionnalités » dit qu'un emplacement se paie quand il a plusieurs
prétendants. Une palette en a quinze.

**Fait le 30/10** (ADR-0017) : `>` ou ⇧⌘P. Les vues, les réglages, les
panneaux, une bascule par fonctionnalité générée depuis le registre, et les
commandes que déclarent les fonctionnalités — annuler, formater la note.

### Une note créée s'ouvre en Édition — fait le 28/10

`modeNoteDefaut` existe (`domain/settings.ts`, `apercu` par défaut) et vaut
pour toute note ouverte. Ce qui manque, c'est que la création est un autre
moment : une note vide en Aperçu ne montre rien, et le premier geste est
toujours le même — changer de mode.

Coût : un mode initial passé par `App.vue` à la création (le `:key` de
`NoteVue` force déjà le remontage, donc le `ref` reprendra la valeur), ou un
réglage `modeNoteNouvelle` à côté de l'autre. Une ligne de domaine, une
d'interface, un test.

Une nuance qui ne change pas la règle : avec un modèle, une note créée n'est
pas vide — le modèle Sujet la remplit. La formulation qui tient dans les deux
cas : **une note qu'on vient de créer s'ouvre là où on peut taper.**

### Autre chose que des sujets : documentation, et le reste

C'est la demande importante, et sa prémisse est à moitié fausse — ce qui est
une bonne nouvelle.

**Ce qui marche déjà.** Une note se range où l'on veut : `newEntity()` prend
un dossier, `normaliseFolder()` le nettoie, et la fenêtre « Nouvelle note »
propose les dossiers déjà présents. `documentation/ors/api-commandes.md`
s'écrit aujourd'hui. Et `domaine:` — le champ `area` — nomme déjà
l'application : c'est la clé que la conversion du coffre pro a posée sur
320 notes, et le filtre d'en-tête la lit. *Une documentation de l'application
ORS*, c'est donc une note, dans `documentation/ors/`, avec `domaine: ors`.
Rien à construire.

**Ce qui manque vraiment.** La barre latérale groupe par **type**, jamais par
dossier. Les 254 notes non rattachées du coffre pro et tous les documents
atterrissent dans le même tas « Notes ». Le blocage n'est pas dans le format,
il est dans la navigation.

| Option | Ce que ça change | Coût | Risque |
|---|---|---|---|
| A. Dossier + `domaine:` | rien, c'est l'existant | nul | la barre latérale ne le montre pas |
| B. Navigation par dossier | un arbre de dossiers dans la barre latérale, à côté des types | faible | aucun — le format ne bouge pas |
| C. Types déclarés par le coffre | `TYPES` cesse d'être fermé | élevé | celui d'ADR-0014 |

**B : fait le 28/10** — et la prémisse était plus fausse encore que dit ici.
Le groupement par dossier **existait** ; il était seulement plat, si bien que
`documentation/ors` et `documentation/crm` se suivaient comme deux titres
sans rapport et que `documentation` n'était rien qu'on puisse plier. C'est
maintenant un arbre, le compte d'un titre étant ce qu'il y a dessous. Le
format ne bouge pas, Obsidian ouvre toujours le coffre, et « où est ma
documentation ORS ? » se répond d'un clic.

**C est à instruire, pas à décider sur un coup de tête.** Ouvrir `TYPES`,
c'est : `Project`, `Action`, `Meeting` et `Decision` cessent d'être des
interfaces TypeScript pour devenir des formes déclarées ; `fields.ts` devient
une donnée ; `frontmatter.ts` ne peut plus traduire par table fixe ; la barre
latérale, les modèles et le coffre de démonstration suivent. Quelques jours.
Mais le coût n'est pas la vraie question : **un système de types que
l'utilisateur entretient lui-même est exactement le fourre-tout qu'ADR-0014 a
fui.** Obsidian ne refuse rien parce que tout y est possible. Le jour où
Cairn laisse déclarer douze types, il cesse de refuser aussi.

Un compromis qui tient sans rouvrir ADR-0014 : **un septième type fermé,
`document`**, avec son dossier `documentation/`, son `domaine` mis en avant
et aucun statut. Une journée, et la promesse est intacte — six types fermés
ou sept, le modèle refuse toujours. À ne prendre que si B ne suffit pas : si
une deuxième demande du même genre arrive (« et les comptes rendus de
veille ? »), alors c'est C qu'il faut instruire, avec son ADR.

### Cairn comme point d'entrée vers les applications dédiées

Demandé le 28/10 : *Cairn peut-il devenir le point d'entrée de toutes mes
actions — analyses de PO, suivi, dépôts d'une autre équipe, documents,
graphiques, schémas ?*

Oui, et c'est exactement ce qu'ADR-0014 a décidé. Mais « point d'entrée » veut
dire trois choses différentes, qui ne coûtent pas la même chose.

**1. Ouvrir un fichier dans son application native — fait.** Le chemin sous le
titre d'une note l'ouvre, « Finder » le révèle, et la convention des schémas
est déjà écrite : garder la source à côté de son export, afficher l'export,
ouvrir la source d'un clic. Un `.drawio`, un `.xlsx`, un `.sketch` s'ouvrent
là où ils s'éditent.

**2. Ouvrir une adresse — réparé le 28/10, et c'était cassé.** `ouvrirUrl`
existait sans aucun appelant ; un lien vers un ticket quittait Cairn au lieu
de l'ouvrir. Il reste une limite nommée : la portée Tauri autorise `http`,
`https`, `mailto`, `tel`, plus `vscode` et `cursor` ajoutés explicitement. Un
schéma d'application de plus — `slack://`, `obsidian://`, `figma://` — demande
une ligne dans les capacités et une recompilation. C'est le prix assumé, le
même que pour les hôtes de calendrier : une liste nommée vaut mieux qu'une
ouverture au tout-venant.

**3. Faire pendre ces liens à une note typée — c'est là qu'est le produit.**
Un lien dans le corps d'une note marche déjà. Ce qui manque, c'est qu'il soit
une *propriété*, donc interrogeable : aujourd'hui `repo:` est le seul champ de
ce genre, réservé aux sujets, et limité à un dépôt de code.

| Option | Ce que ça donne | Coût | Risque |
|---|---|---|---|
| A. Des liens dans le corps | marche aujourd'hui | nul | rien n'est interrogeable, rien n'est au même endroit d'une note à l'autre |
| B. Un champ `liens:` sur toute note | une liste nom → adresse, affichée en haut, filtrable par un bloc `hub` | faible | le fourre-tout, si on n'en nomme pas les entrées |
| C. Des cibles déclarées par le coffre | `jira: ORS-128` se résout en adresse par un gabarit réglé une fois | moyen | il faut une syntaxe et un endroit pour la régler |

**B est la bonne marche suivante**, et elle est petite : un contrôle de plus
dans `Properties.vue`, de la même famille que celui des variables — des
lignes nom/valeur, le nom étant un libellé et la valeur une adresse. Ça rend
possible « tous mes tableaux de bord », « le Confluence de ce sujet », et ça
se range dans le frontmatter, donc Obsidian le lit.

**B : fait le 29/10.** `liens:` est une table libellé → cible sur toute
note, éditée dans les propriétés, affichée en pastilles sous le titre dans
les trois modes. Une cible à schéma part au système comme adresse ; sans
schéma, c'est un chemin — absolu, en `~/`, ou relatif au coffre. Une table
plutôt qu'une liste : le libellé est ce qu'on lit, et deux liens sous un même
nom seraient un de trop à distinguer. Un `liens:` écrit autrement par un autre
outil — une liste, par exemple — n'est pas réinterprété : il reste dans
`extra` et repart tel quel.

Ce que le chantier a fait remonter, et qui valait plus que lui :

- **ouvrir un fichier dans son application native n'avait jamais marché.**
  La capacité `opener:allow-open-path` n'avait aucune portée, et tous les
  appelants passaient un chemin relatif au coffre. Corrigé juste avant, sans
  quoi la moitié de `liens:` n'aurait rien ouvert.
- **un champ du modèle qu'on ne savait pas lire était effacé** à la première
  sauvegarde : `unknownKeys` le tenait pour connu à cause de son nom, le côté
  typé était vide, et `toFile` écrasait la copie d'`extra` par un
  `undefined`. `variables:` écrit en liste en était déjà victime.

Ce qui reste de B : **l'interroger.** Les liens ne sont pas dans l'index, donc
aucun bloc `hub` ne répond à « les sujets sans tableau de bord ». Il faudrait
une colonne ou une table de plus, et une montée de version du schéma SQLite.
À faire quand la question se posera devant un vrai coffre.

**C est ce qui rend l'ensemble supportable** le jour où il y a quarante
notes : on ne recopie pas `https://jira.example.com/browse/` quarante fois,
on écrit `jira: ORS-128` et un gabarit de coffre fait le reste. Mais C sans
B n'a pas de sens, et B seul rend déjà service. À faire dans cet ordre.

**Ce qu'il ne faut pas faire : afficher ces applications dans Cairn.** Ni
iframe, ni vue web intégrée, ni client Jira maison. La CSP les interdit
aujourd'hui (`default-src 'self'`) et c'est une bonne chose : le jour où
Cairn affiche Jira, il devient un navigateur mal écrit, et le pari du produit
— la structure portée par le modèle de données — est remplacé par la course à
l'intégration. Le point d'entrée *lance* ; il n'absorbe pas.

### `systemDark` redevient `system` — fait le 28/10

Le passage à l'anglais avait collé un mot de thème sur quatre réglages qui ne
parlent pas tous de thème : la police du système, la langue du système et
l'éditeur par défaut du système s'appelaient `systemDark`.

Ce qu'on a appris en le faisant, et qui vaut pour la prochaine migration de
réglage : **`normalise()` en fait déjà la moitié.** Il valide chaque champ
par `oneOf(valeurs, stocké, défaut)`, donc une valeur devenue inconnue
retombe sur le défaut. Quand la valeur fautive *est* le défaut — c'était le
cas pour `theme`, `polices.*` et `langueUI` — le renommage se migre tout
seul. Il n'a fallu écrire une ligne que pour `editeurCode`, dont le défaut
est `vscode` : sans elle, quelqu'un ayant choisi « éditeur par défaut du
système » se serait retrouvé sur VS Code sans rien voir. Elle peut partir à
la version suivante.

`clair` et `sombre` n'ont pas bougé : les renommer aurait été une vraie
migration, avec une vraie perte possible, pour rien.

**Et ce que l'accident a laissé derrière lui**, qui est la partie intéressante
pour la suite : trois clés de traduction manquaient — `sidebar.review`,
`editeur.systemDark`, `theme.systemDark` — et les trois s'affichaient telles
quelles à l'écran, repérées par l'utilisateur et non par les tests. Le filet
des clés manquantes a donc été élargi trois fois dans la journée, chaque fois
sur une forme que la précédente ne voyait pas :

| Forme | Exemple | Ce qui la rendait invisible |
|---|---|---|
| appel littéral | `t('sidebar.filter')` | — (déjà couverte) |
| propriété de table | `label: 'sidebar.review'` | la clé n'atteint `t` que par une variable |
| valeur de table | `systemDark: 'theme.systemDark'` | idem, sans même un nom de propriété reconnaissable |

La troisième est bornée par le **domaine** et non par la syntaxe : une chaîne
en forme de clé n'est exigée que si le catalogue possède déjà son premier
segment. Ça attrape la faute à l'intérieur d'une famille connue, qui est
celle qui revient ; ça ne dit rien d'un espace de noms entièrement faux,
comme `editeur.` l'était. Cette dernière faille reste ouverte, et elle est
peut-être sans remède raisonnable.

### Exécuter du code et avoir des variables en Aperçu

La moitié de cette demande marche déjà, et il vaut mieux le dire
précisément : `Preview.vue` rend bien `CodeCell.vue`, bouton « Exécuter »
compris, et lui passe les variables du coffre **et** celles de la note — la
cellule affiche son badge `vars:`. Les cellules sont actives par défaut. Si
une cellule ne s'exécute pas depuis l'Aperçu sur un coffre réel, c'est un
bogue à regarder, pas une fonctionnalité à écrire.

**Le vrai trou est à côté, et il est net : les variables d'une note ne
s'éditent nulle part dans l'application.** `Settings.vue` édite celles du
coffre. `fields.ts` ne liste pas `variables` parmi les champs éditables, donc
`Properties.vue` ne les montre pas. Pour donner une variable à une note, il
faut ouvrir le fichier dans un autre éditeur et taper le YAML à la main. Sur
un produit dont le pari est que la structure est l'affaire de l'outil, c'est
un trou.

Ce qu'il faut : un contrôle `variables` — des lignes clé/valeur, le même
geste que dans les réglages, avec le même refus (un nom qu'on ne peut pas
écrire dans le code est un piège). Une demi-journée avec ses tests.

**Fait le 28/10.** Un contrôle « variables » dans `Properties.vue`, avec deux
refus — un nom qu'on ne peut pas écrire dans le code, un renommage sur un nom
déjà pris — et une lecture de valeur qui n'est volontairement pas un parse
YAML.

**Le partage d'état entre cellules aussi**, et la ROADMAP laissait le choix
ouvert entre un processus persistant par note et une sérialisation explicite.
C'est la seconde : un processus qui survit à sa cellule défait le verrou qui
rend l'exécution sûre — le chemin fixe est la seule chose que l'application
puisse faire exécuter. `vars` est devenu un proxy dont le `set` imprime sur la
sortie standard, préfixé d'un séparateur ASCII ; `readEmitted` reprend ces
lignes avant tout affichage. Rien n'est écrit dans le coffre : ces valeurs
vivent le temps où la note reste ouverte.

Reste, plus cher : **modifier le code d'une cellule sans quitter l'Aperçu.**
La cellule y est un `<pre>` en lecture seule. La mécanique d'écriture à la
bonne position existe pourtant déjà — `@output` réinjecte la sortie à un
décalage absolu, section comprise. Un petit CodeMirror en place réutiliserait
ce chemin.

### Un panneau de droite — fait le 29/10

**Fait** : plan, rétroliens et notes proches, dans une colonne de 16 rem à
droite de la note, pliable par ⌥⌘B ou par son bouton, et qui laisse un rail
une fois pliée — un panneau qu'on ne rouvre qu'au raccourci est un panneau
qu'on oublie. Les rétroliens ne restent en bas de la note que lorsque le
panneau est plié.

Ce que l'écriture a appris :

- **le plan va au titre dans le mode ouvert.** Un diagnostic bascule en
  Édition, parce qu'il y a quelque chose à corriger ; lire le plan d'une note
  et être jeté dans un éditeur pour ça serait la mauvaise réponse. L'Aperçu
  défile et ne déplie que les sections qui cachent le titre visé.
- **le plan nomme les titres comme l'éditeur par blocs les tient** : sans
  leurs marques en ligne. `findAnchor` compare au `textContent` de
  ProseMirror, où `## Le **plan**` s'écrit « Le plan ».
- **aller à un titre dans l'éditeur par blocs ne faisait pas défiler.** La
  sélection se posait au bon endroit, la page restait où elle était : le
  conteneur qui défile est le `<main>` de la fenêtre, hors de l'éditeur. Les
  diagnostics avaient le même défaut, qu'aucun test ne pouvait voir.
- **les notes proches partent du vecteur déjà stocké** (`IndexPort.proches`),
  sans appel à Ollama à l'ouverture. Une note sans vecteur le dit — « rien de
  proche » et « rien de calculé » sont deux réponses, et seule la seconde se
  règle d'un clic.

**Les propriétés n'y sont pas allées.** En Aperçu, elles se modifient ; dans
une colonne de 16 rem, une ligne de jalon — case, intitulé, date, croix — ne
tient pas. Les y mettre demande d'abord la présentation « à la manière
d'Anytype » (plus bas) : les champs structurants en tête, le reste replié.

Ce qui était écrit avant :


La question n'est pas le panneau, c'est ce qu'on y met. Trois choses existent
déjà et sont mal placées :

- **le plan de la note.** `domain/outline.ts` découpe déjà la note en
  sections et connaît ses titres — c'est lui qui porte le pliage. Rien ne
  l'affiche comme un sommaire navigable.
- **les rétroliens.** Rendus en bas de `NoteView.vue`, après le corps. Sur
  une note longue, personne ne descend jusqu'à eux. Leur place est à côté.
- **ce qui ressemble à cette note.** La recherche sémantique est câblée
  (cosinus sur 5 000 vecteurs, ~9 ms) et ne sert que la vue Recherche. « Cinq
  notes proches de celle-ci », calculé à l'ouverture, est la seule chose du
  produit qui trouve ce qu'on ne cherchait pas.

Et les propriétés, qui occupent aujourd'hui toute la largeur du texte en
Aperçu alors qu'elles se consultent du coin de l'œil.

Coût : une troisième colonne dans `App.vue` — la mise en page est déjà un
`flex h-full` —, un réglage de pliage symétrique de `sidebarPliee`, et un
raccourci. Attention à la tentation du registre : le panneau a quatre
prétendants, dont trois sont du noyau. Un emplacement de plus n'est pas
évident ici, contrairement à la palette.

### Deux notes en même temps

Les onglets existent (`Tabs.vue`, `reconcileTabs`). Partager l'écran, c'est
**deux panneaux ayant chacun sa barre d'onglets et son onglet actif**, pas
deux notes collées.

Ce que ça touche : `active` devient un état par panneau, `choose()` doit
savoir **quel** panneau reçoit, un onglet doit pouvoir passer d'un panneau à
l'autre, et le bouton « ◎ » doit savoir ce que « la note courante » veut
dire.

Le vrai risque est ailleurs : **deux panneaux sur la même note.** Chaque
`NoteVue` tient son brouillon ; deux brouillons sur un fichier, et le dernier
enregistrement gagne sans rien dire. Soit on l'interdit — le second panneau
suit le premier —, soit on partage le brouillon. À trancher avant d'écrire,
pas pendant.

### Milkdown à jour, et ses greffons — fait le 28/10

Passé en 7.23 avec `clipboard`, `cursor`, `trailing` et `indent` ; le tableau
ci-dessous reste la règle pour la suite.

Installé : 7.22.3. Publié : **7.23.0**. Une mineure d'écart, à passer sans
cérémonie — mais c'est `milkdown.test.ts` qui dit si la montée est sans
risque, pas le numéro de version : il garantit qu'ouvrir et enregistrer une
note sans y toucher ne salit pas l'historique Git du coffre.

« Ajouter tous les greffons » : non, et pas par principe.

| Greffon | Version | Ce qu'il apporte | Verdict |
|---|---|---|---|
| `plugin-clipboard` | 7.23.0 | coller du Markdown en gardant sa structure | **oui** — c'est le geste fréquent qu'on fait mal |
| `plugin-cursor` | 7.23.0 | curseur de dépôt, sélection d'un bloc entier | **oui** — faible coût, gain direct sur les poignées |
| `plugin-trailing` | 7.23.0 | un paragraphe vide en fin de document | **oui** — sans lui on ne peut pas écrire après un tableau final |
| `plugin-indent` | 7.23.0 | Tab indente dans les listes | **oui** |
| `plugin-slash`, `plugin-tooltip` | 7.23.0 | menu « / », barre de sélection | **non** — nous avons les nôtres (`ui/milkdown/slash.ts`) ; les remplacer serait une régression |
| `plugin-emoji` | 7.23.0 | `:tada:` | cosmétique, à voir |
| `plugin-math` | **7.5.9** | KaTeX | **pas en l'état** — dix-huit mineures de retard sur le cœur |
| `plugin-diagram` | **7.7.0** | mermaid dans l'éditeur | **non** — `features/diagrams` le rend déjà, et le greffon est en retard |
| `plugin-upload` | 7.23.0 | dépôt d'image | **non** — `NoteView.vue` gère déjà le dépôt et l'attachement |
| `crepe` | 7.23.0 | éditeur clés en main | **non** — c'est un éditeur entier, il remplacerait le nôtre |

La règle qui sort de ce tableau : **un greffon qui double une de nos
fonctionnalités est une dette, pas un gain.** Quatre à prendre, le reste à
laisser.

Quant à « corriger les problèmes liés à ce greffon » : les trois connus sont
déjà écrits ailleurs dans ce document — le marqueur d'encadré visible en
Édition, `preserverEncadres` qui est un correctif de chaîne, et le pliage des
sections absent de l'Édition. Aucun ne se règle par une montée de version :
chacun demande son décorateur ProseMirror.

### Une mise en page à la Trilium

La capture montre trois choses distinctes, et c'est de les confondre que la
demande paraît chère.

1. **Des encadrés colorés avec titre et icône** — déjà là. Le bloc vert de la
   capture est un encadré ; `features/formatting` et `domain/callouts.ts` les
   rendent, à la syntaxe d'Obsidian (`> [!tip]`). Rien à faire.
2. **Du texte surligné et des formules** — deux greffons markdown-it
   (`==surligné==`, KaTeX). Faible coût côté Aperçu. **Le travail est côté
   Édition** : ce que Milkdown ne modélise pas, il le détruit à
   l'enregistrement. `==x==` est de la syntaxe Obsidian et doit le rester
   (ADR-0001), donc c'est `milkdown.test.ts` qui dira si le format survit à
   l'aller-retour. C'est là que passe le temps, pas dans le rendu.
3. **La grille de cartes** — la vraie demande, et la plus chère.

Sur le point 3, Trilium fait quelque chose que Cairn ne peut pas imiter
directement : ses notes forment un arbre, et une note parente se rend comme
une collection de ses enfants — Grille, Liste, Calendrier, Tableau,
Présentation. Cairn n'a pas d'arbre : il a un index et des requêtes.
L'équivalent n'est donc pas une vue de dossier, c'est **une vue de bloc `hub`
de plus** :

```
vue: cartes
```

Une carte par note trouvée, titre en tête, début du corps dessous, en grille
responsive. C'est la neuvième vue après `table`, `liste`, `compteur`,
`barres`, `gantt`, `calendrier`, `kanban` et `chronologie` ; elle coûte ce
que coûte une vue, c'est-à-dire sa requête partagée et son rendu à elle — la
dette d'affichage déjà notée plus haut.

Ce que `vue: cartes` ne donnera **pas** : la capture montre des cartes au
contenu libre (« Code blocks », « Math », « Checkbox lists »), chacune étant
une note à part entière. Ça, c'est une mise en page faite à la main, pas le
résultat d'une requête. Si on la veut, c'est une clôture de plus — des
colonnes déclarées, du Markdown dedans — et c'est un autre chantier, à
instruire séparément. Le rendre lisible par Obsidian serait d'ailleurs sa
première contrainte.

### Et deux choses que personne n'a demandées

- ~~**Un bloc `hub` ne sait pas filtrer sur `domaine`.**~~ **Fait** : la clé
  s'écrit `contexte:` dans le bloc, comme dans le vocabulaire des requêtes. `CRITERION_KEYS`
  connaît `texte`, `types`, `projet`, `statuts`, `tags`, `depuis`, `jusqu`,
  `trier`, `limite` — pas `contexte`. On peut donc *grouper* par domaine mais
  pas *filtrer* dessus. Sur un coffre où 320 notes portent `domaine:`, c'est
  la clé qu'on veut écrire en premier, et il manque une ligne dans un `Set`.
  C'est aussi ce qui rendrait `vue: cartes` utile le jour où elle existera.
- ~~**Rien ne rattache en masse.**~~ **Fait le 29/10.** Un coffre client
  converti comptait 254 notes non rattachées et 102 actions sans échéance :
  deux cents allers-retours depuis l'interface. La barre latérale sélectionne
  désormais à la manière du Finder — ⌘-clic sur une note, ⇧-clic pour une
  plage, ⌘-clic sur un en-tête pour tout le groupe (en vue par dossier, les
  sous-dossiers compris : un import arrive en arbre). Un bandeau au pied du
  panneau rattache à un sujet ou pose une échéance.

  Ce que l'écriture a appris :

  - **une réunion reçoit le sujet en plus des siens**, elle ne le remplace
    pas : elle peut en concerner plusieurs, et écraser la liste en perdrait
    sans le dire. Une personne n'a pas de sujet, une note n'a pas
    d'échéance : la note est **laissée de côté et comptée**, avant le geste
    (« 3 ne portent pas ce champ ») et après (« 1 laissée de côté »).
  - **détacher n'est jamais le choix par défaut.** La première version
    proposait « — aucun — » comme valeur vide du sélecteur, donc le bouton
    disait « Détacher » tant qu'on n'avait rien choisi — et le premier clic
    vidait la sélection de ses sujets.
  - **le geste s'écrit hors du chemin d'enregistrement ordinaire.** Formater
    le corps ou relancer une récurrence est juste pour la note qu'on édite, et
    une surprise sur deux cents notes qu'on voulait seulement rattacher.
  - **le journal garde la valeur d'avant, note par note**, puisqu'elles ne
    portaient pas toutes la même. L'annulation ne remet en place que les
    notes qui tiennent encore la valeur posée : une note retouchée depuis est
    laissée telle quelle.

  **Puis depuis la recherche.** Le filtre de la barre latérale cherche du
  texte ; « les 254 non rattachées » sont un critère. `Criterion` gagne
  `sans: [projet | echeance]` — en SQL, dans l'index factice par `lacks()`,
  et dans les blocs `hub` — et la recherche avancée deux filtres, des cases à
  cocher et le même bandeau. Ce que l'écriture a appris :

  - **une réunion rattachée passait pour « sans sujet ».** Elle porte ses
    sujets dans `projets`, une liste que la colonne `projet` ne voit jamais ;
    le SQL lit la liste dans le JSON stocké. Un test oblige SQLite et
    `lacks()` à répondre la même chose.
  - **les modèles sortaient en tête des non rattachées**, et le premier essai
    en a rattaché un. Son frontmatter est recopié dans chaque note créée à
    partir de lui : c'était rattacher toutes les réunions à venir. `_modeles/`
    est exclu de `sans:` comme du geste.
  - **la recherche plafonnait à 200 résultats.** Une sélection prise dans une
    liste tronquée laisse le reste sans le dire ; le plafond est désormais
    celui du SQL, 1 000.

  Pas fait : cocher depuis un bloc `hub` dans une note. La recherche suffit,
  et un bloc qui écrit dans le coffre n'est plus une vue.

---

## Plus tard

### Autres vues de bloc `hub`

Le bloc `hub` rend `table`, `liste`, `compteur`, `barres`, `gantt`,
**`calendrier`**, **`kanban`** et **`chronologie`**. Ce qui reste :

| Vue | Ce qu'elle montre | Coût |
|---|---|---|
| `cartes` | Une carte par note : titre, début du corps, en grille | Moyen — demandée le 28/10, voir « Une mise en page à la Trilium » |
| `jauge` | Un ratio : actions terminées sur total, jalons franchis | Très faible, mais `compteur` + `barres` couvrent déjà presque tout |
| `tendance` | Un compteur dans le temps, par semaine | Moyen — exige d'agréger sur une date, pas seulement de grouper |
| `matrice` | Croiser deux champs : domaine × statut | Moyen — `agreger` ne groupe que sur un champ |
| `graphe` | Les notes et leurs liens | Élevé, et c'est ce qu'Obsidian fait déjà mieux |

Deux remarques valent plus que la liste :

- **Une vue n'a d'intérêt que si elle répond à une question qu'on se pose.**
  `graphe` est le plus impressionnant et le moins utile : on le regarde une
  fois. `calendrier` et `kanban` se consultent toutes les semaines — c'est
  pourquoi ce sont elles qui ont été faites en premier.
- **Chaque vue est une dette d'affichage.** Elles partagent la requête, pas le
  rendu. Extraire le composant comme pour le Gantt est ce qui évite que la vue
  autonome et le bloc divergent — le calendrier du bloc est pour l'instant un
  rendu distinct de celui de l'agenda, et c'est une dette à solder.

### Glisser-déposer dans le kanban

Le tableau se lit ; il ne se manipule pas. Déplacer une carte écrit dans le
coffre : il faut une cible de dépôt par colonne, l'écriture du champ, et le
cas du champ qui n'est pas une liste fermée — déposer dans une colonne
« projets/refonte » voudrait dire quoi ? À cadrer avant d'écrire.

### Schéma de réglages dans le manifeste — fait le 30/10

ADR-0017 : six genres de champ et un composant libre pour les listes. Le
`v-if` par identifiant a disparu, et la recherche sémantique a perdu sa
seconde case à cocher. Reste : les libellés pointent encore vers le
catalogue du noyau.

`Settings.vue` écrivait encore à la main le bloc de chaque fonctionnalité. Le
manifeste porte le libellé, la description, la clé d'activation et les
permissions ; il lui manque le schéma de ses réglages propres (modèles, langue,
seuils). Le jour où il le portera, le `v-if` par identifiant disparaît et le
panneau se rend tout seul.

### Pliage des sections en mode Édition

L'aperçu plie et déplie par titre. Milkdown ne le fait pas : il faudrait un
décorateur ProseMirror par titre et un état de pliage dans la vue. Même famille
que les correctifs de `ui/milkdown/`, mais plus gros.

### Les propriétés à la manière d'Anytype

Repéré au panorama d'ADR-0016. Anytype n'est pas un candidat — pas de
Markdown, licence non libre — mais c'est l'outil dont le modèle ressemble le
plus à celui de Cairn, et son **ergonomie des propriétés** est meilleure que
la nôtre : une note y montre d'abord les quelques champs qui définissent son
type, juste sous le titre, et un champ vide reste visible comme une place à
remplir au lieu de disparaître.

Ce que ça donnerait ici, dans `Properties.vue` :

- **les champs structurants en tête**, par type — statut et échéance d'une
  action, participants d'une réunion — et le reste replié ;
- **un champ vide qui se voit**. C'est le point qui sert le pari du produit :
  « actions sans échéance » est un indicateur du tableau de bord, mais
  l'action elle-même ne dit rien de ce qui lui manque. Le manque doit se voir
  là où il se corrige, pas seulement là où il se compte.

Ce que ça ne veut **pas** dire : des types déclarés par l'utilisateur. Anytype
les permet, et c'est l'option C de « Autre chose que des sujets », qu'ADR-0014
tient à distance. On reprend la présentation, pas le modèle ouvert.

Coût faible, aucun changement de format.

### Des expressions en ligne, à la manière de SilverBullet

Repéré au panorama d'ADR-0016. SilverBullet insère une valeur calculée **au
milieu d'une phrase** (`${…}`), là où Cairn n'a que des blocs. Un bloc `hub`
`vue: compteur` occupe un paragraphe pour afficher un nombre ; une note de
sujet voudrait plutôt écrire « il reste 4 actions ouvertes, dont 1 en
retard ».

La forme qui tiendrait les règles existantes :

- le critère reste un **`Criterion`**, jamais du code ni du SQL (ADR-0006) —
  une expression en ligne est un `compteur` sans cadre, pas un langage ;
- **ce qu'Obsidian affiche doit rester lisible** : la syntaxe retenue doit se
  dégrader en texte compréhensible, pas en ponctuation cassée. C'est la
  première contrainte à instruire, avant le rendu ;
- l'éditeur par blocs doit la préserver à l'aller-retour, et c'est
  `milkdown.test.ts` qui le dira — comme pour `==surligné==`.

SilverBullet sert aussi de **point de comparaison pour le plafond de
`Criterion`**. ADR-0006 prévoit qu'au-delà, on passe en cellule TypeScript.
SilverBullet montre une voie intermédiaire — un langage de requête dans la
page. À regarder le jour où une demande bute sur `Criterion` sans justifier
une cellule, pas avant.

### Recherche sémantique

Voir « Prochain ».

### Greffons tiers

Troisième étape de l'isolation, voir plus bas.

## Écarté, et pourquoi

Ces points ont été instruits et refusés. Les rouvrir demande un fait nouveau.

| Sujet | Raison |
|---|---|
| **Excalidraw intégré** | React-only. Embarquer React dans une application Vue rendrait le projet bi-framework (ADR-0007). Les schémas s'ouvrent dans leur application native. |
| **Notifications système** | Une application fermée ne peut rien notifier, et quand elle est ouverte le résumé du jour est déjà sous les yeux. Y arriver supposerait un agent de fond permanent — un autre produit (ADR-0011). |
| **OAuth Google / Microsoft** | Un secret client ne peut pas rester secret dans une application locale, et Microsoft professionnel exige un consentement d'administrateur. L'abonnement iCal donne 90 % de la valeur pour une fraction du travail. |
| **`sqlite-vec`** | `plugin-sql` n'expose pas le chargement d'extensions ; l'utiliser imposerait d'écrire du Rust (ADR-0005). Remplacé par un cosinus en TypeScript, suffisant à l'échelle d'un coffre personnel. |
| **ffmpeg** | Le webview sait déjà décoder l'AAC. Ajouter une dépendance externe n'achetait rien (ADR-0008). |
| **Mode web** | Un navigateur ne peut ni ouvrir un document natif, ni capter le son système, ni lire le coffre. La couture est préservée, la conception n'est pas tordue pour autant (ADR-0002). |

---

## Isolation des fonctionnalités

**Étapes 1 et 2 faites.** Le code est organisé par fonctionnalité sous
`src/features/`, et le host rend un registre au lieu de citer les composants.

1. ~~**Dossiers par fonctionnalité**~~ — fait. Neuf fonctionnalités portent
   leur domaine, leurs adaptateurs et leur interface côte à côte.
2. ~~**Registre de contributions**~~ — fait. `features/types.ts` définit ce
   qu'une fonctionnalité déclare, `features/index.ts` les recense, et
   `NoteVue` rend `apportsNote(FONCTIONNALITES, contexte)`. Les règles de
   couches sont vérifiées par `architecture.test.ts`.
3. **Greffons tiers** — chargement de code externe. Demande en plus une API
   stable et versionnée, un bac à sable, et une politique de confiance. C'est
   un autre produit, et rien ne l'exige aujourd'hui.

**Les neuf fonctionnalités ont un manifeste**, y compris les trois qui
n'apportent rien à une note. Chacune déclare son libellé, sa description, sa
clé d'activation, ses permissions Tauri et ses propres messages. Le panneau de
réglages se rend à partir du registre.

Ce qui reste du chantier, et qui a de la valeur sans aller jusqu'aux greffons :

- **Schéma de réglages dans le manifeste** — voir « Plus tard ».
- **Un second type d'emplacement : le rendu d'une clôture.** Trois
  fonctionnalités se disputent le même point de contribution — `diagrams` rend
  ```mermaid, `hub` rend ```hub, `cells` rend ```ts run — et aucune ne passe
  par le registre : `Preview.vue` les cite en dur. C'est **le** cas qui mérite
  un type d'emplacement de plus, parce qu'il a trois demandeurs. Il demande sa
  propre règle : une clé d'enregistrement (le langage de la clôture), une
  interdiction de collision, et un ordre en cas d'égalité.
- **Un troisième, le cycle de vie, n'en vaut pas la peine.** La capture rapide
  possède une fenêtre et un raccourci global, enregistrés au démarrage et
  retirés à l'extinction. Elle est la seule. Inventer un type d'emplacement
  pour un unique demandeur coûte plus qu'il ne rapporte — le registre paie
  quand un emplacement a plusieurs prétendants, pas avant.

---

## Avant toute ouverture au public

**Retirer toute mention d'un client — de l'arbre de travail et de tout
l'historique Git.** Condition de publication, pas une tâche de la file : rien
ne sort tant qu'elle n'est pas remplie. Le dépôt est privé aujourd'hui, et
c'est ce qui rend l'inventaire tenable — il se fait une fois, froidement,
avant de décider quoi que ce soit.

Ce qu'il y a, relevé le 28/10/2026 : **neuf mentions dans six fichiers**, et
elles ne se valent pas.

- **Trois dans ce fichier**, en prose. Les plus faciles : un coffre nommé sert
  d'exemple, un coffre anonyme sert aussi bien.
- **Deux commentaires de code**, dans `features/hub/domain/hub.test.ts` et
  `ui/Areas.vue`. Même traitement, même coût.
- **Trois dans des données de test**, dans `features/journal/domain/` — et
  celles-là mordent. Ce ne sont pas des commentaires mais des valeurs de
  domaine, et `journal.test.ts` compare une **chaîne attendue** qui les
  contient. Renommer la donnée sans renommer l'attendu casse le test ; renommer
  l'attendu sans la donnée aussi. Les deux ensemble, ou rien.

À part, et plus lourd que les neuf : **`fr.t2ym5u.cairn`**, l'identifiant
du paquet dans `tauri.conf.json`. C'est l'employeur, pas un client, mais il
part dans l'application livrée. Le changer n'est pas cosmétique — macOS range
les préférences et la portée du Trousseau sous cet identifiant, donc une
installation existante perd ses réglages. `CLAUDE.md` note déjà la même
contrainte pour la clé `personal-hub`, et pour la même raison.

### L'historique, qui est le vrai sujet

Nettoyer l'arbre ne sert à rien tant que l'historique parle : un dépôt public
livre ses cent vingt-huit commits avec le reste.

Ce qu'il y a dedans :

- **Six commits nomment un client dans leur corps** ; aucun dans son objet.
  C'est la prose des messages qui porte le détail — un coffre, son nombre de
  notes, ce qui y a cassé.
- **Deux identités d'auteur**, et c'est ce qu'on ne voit pas en lisant les
  messages : sept commits sont signés d'une adresse professionnelle qui nomme
  l'employeur. Elle n'est écrite nulle part dans le texte, elle est dans
  l'en-tête de chaque commit concerné.

La réécriture se fait avec `git filter-repo` — présent sur la machine ;
`filter-branch` est abandonné en amont et n'a pas à servir. Deux passes, une
par problème : `--replace-text` pour les noms dans les messages,
`--mailmap` pour ramener les sept commits sur l'identité de publication. Les
cent vingt-huit SHA changent, donc `push --force`.

**Et c'est là que GitHub pose son piège.** Une force-poussée ne supprime pas
les anciens objets : ils restent joignables par leur SHA — par l'API, par les
vues en cache, par un fork — jusqu'à un ramasse-miettes qu'on ne déclenche pas
soi-même. La seule manière fiable de les faire disparaître est de **supprimer
le dépôt et d'en pousser un neuf**.

Ce qui tombe bien : le dépôt a été créé le 28/10/2026, poussé une fois, zéro
fork, et il est privé. Le supprimer et le recréer ne coûte rien **aujourd'hui**
— et ce coût ne fera qu'augmenter. À faire avant que quiconque clone.

**L'ordre compte.** Arbre d'abord, historique ensuite : l'inverse oblige à
réécrire deux fois. Et le commit qui nettoie l'arbre sera lui-même dans
l'historique réécrit, donc son propre message ne doit nommer personne.

### Le filet, et pourquoi il est tordu

Une fois l'arbre et l'historique propres, un filet éviterait la rechute. Il en
faut **deux**, et c'est l'inventaire ci-dessus qui le dit : un crochet
`pre-commit` pour l'arbre, un crochet `commit-msg` pour le message — puisque
les six fuites de l'historique sont dans des corps de commit, pas dans du code.
Un filet qui ne regarde que les fichiers aurait laissé passer les six.

Avec une tension à voir en face : **la liste des noms interdits réintroduit ce
qu'elle protège** si elle vit dans le dépôt. Elle devrait tenir hors de
l'arbre — un fichier non suivi, pointé par une variable d'environnement — ce
qui en fait un filet que personne n'hérite en clonant. C'est peut-être le prix,
c'est peut-être la preuve qu'un filet n'est pas le bon outil ici et qu'une
relecture avant publication suffit.

---

## Dettes à surveiller

- ~~**Les gabarits Vue ne sont plus formatés.**~~ Soldé le 28/10 :
  `html.experimentalFullSupportEnabled` fait analyser le document complet au
  lieu d'en extraire le seul bloc `<script>`. C'est **expérimental** au sens
  de Biome — « les correctifs et les nouveautés peuvent changer le formatage
  ou les diagnostics » —, donc une montée de version de Biome est désormais
  un passage à surveiller. Les deux règles de `templates.test.ts` restent :
  elles disent des choses que Biome ne dit pas.

  Ce que l'analyse complète a révélé en s'allumant : **183 diagnostics
  d'accessibilité** invisibles jusque-là. 147 boutons sans `type`, 25
  étiquettes ne désignant aucun contrôle, 9 éléments non interactifs portant
  un clic — ces derniers suppressés un par un avec leur raison, parce que la
  délégation de clic est une conception et non un oubli.

  Et un défaut de méthode, noté parce qu'il s'est produit deux fois le même
  jour : **une correction scriptée sur les gabarits n'est validée ni par les
  tests ni par le typecheck.** La suite ne monte aucun composant ;
  `vue-tsc` a laissé passer un `<div>` sans fermeture. Seul `pnpm build`
  l'attrape, et il n'est pas dans la boucle habituelle. À lancer après toute
  réécriture de masse d'un `.vue`.

- **Le linteur de notes ne tourne que sur la note ouverte.** Un rapport sur
  tout le coffre — « 23 liens morts, dont 11 vers la même note disparue » —
  demanderait de relire chaque note, donc un passage de fond et son avancement.
  `liensMorts()` existe déjà pour ça.

- **Le marqueur d'un encadré reste visible en mode Édition.** L'aperçu le
  masque et colore le cadre ; Milkdown affiche `[!attention]` comme le texte
  qu'il est. Le masquer demanderait un décorateur ProseMirror — même famille
  que les correctifs de `ui/milkdown/`.
- **`preserverEncadres` est un correctif de chaîne**, appliqué à la sortie de
  l'éditeur et non dans l'arbre. Il disparaîtra le jour où remark cessera
  d'échapper un `[` en tête de citation — ou le jour où l'encadré deviendra un
  vrai nœud, ce qui coûterait son éditabilité.


- **Un `.drawio` ou `.excalidraw` ne se prévisualise pas.** Leur export SVG ou
  PNG s'affiche, lui. Convention : garder la source à côté de son export,
  afficher l'export, ouvrir la source dans son application native d'un clic.

- **Hôtes de calendrier énumérés.** Seuls Google et Outlook sont autorisés dans
  les capacités Tauri. Ouvrir le plugin HTTP à tout le web annulerait la
  protection qui empêche une dépendance compromise d'exfiltrer la clé d'API.
  Un autre fournisseur demande donc une recompilation — c'est le prix assumé.
- **L'index n'a pas de transactions, et ne peut pas en avoir.**
  `tauri-plugin-sql` passe chaque requête par `pool.execute()`, qui prend une
  connexion dans un bac de dix et la rend aussitôt : un `BEGIN` et son
  `COMMIT` ne tombent pas forcément sur la même. Le greffon n'expose aucune
  API de transaction ni moyen d'épingler une connexion, et la ruse du
  multi-instruction ne marche pas non plus — toutes nos écritures portent des
  paramètres liés, que sqlx prépare une instruction à la fois. ADR-0001 rend
  la chose tenable : l'index se reconstruit depuis le coffre, qui est la
  seule vérité. Une écriture interrompue laisse l'index faux, pas les notes.

- **Les tests d'adaptateurs ne modèlent pas ce qui casse.** Celui de
  `SqliteIndex` pilote **une** connexion `node:sqlite` ; le vrai greffon en
  utilise dix. La différence est invisible par construction, et c'est
  exactement elle qui a produit les deux pannes du 28/10. Même famille que la
  permission `sql:allow-execute` manquante : le test vérifie la requête, pas
  le droit de l'émettre ni la connexion qui la porte. **Seule l'application
  compilée dit ces choses-là.**

- **Pas de tests d'interface.** Le domaine, les correctifs Milkdown et les
  adaptateurs Tauri sont couverts — `SqliteIndex` sur du vrai SQLite par
  `node:sqlite`, `TauriVault` sur un système de fichiers en mémoire. Les
  composants Vue, eux, ne le sont pas : `architecture.test.ts` et
  `templates.test.ts` lisent leur texte, personne ne les monte.
- **Transcriptions et exécutions sérialisées.** Le chemin de fichier étant figé
  pour verrouiller les arguments, deux opérations ne peuvent pas tourner en
  parallèle. Acceptable en mono-utilisateur.
