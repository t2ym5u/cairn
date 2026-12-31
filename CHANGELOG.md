# Journal des versions

Format inspiré de [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/).
Le produit suit [SemVer](https://semver.org/lang/fr/).

> **Avant ce fichier.** Cairn a vécu 127 commits sans journal de versions.
> Ce qui précède se lit dans `git log`, dont les messages sont écrits pour ça,
> et dans la liste « Où en est le code » de `CLAUDE.md`, plus détaillée que ce
> fichier ne le sera jamais. Rien n'a été reconstitué après coup : la première
> version publiée ne reprend que ce qui a changé depuis la création du journal.

Ce fichier est aussi celui qu'affiche la fenêtre « Nouveautés » de
l'application, une fois après chaque mise à jour : ce qui est écrit ici est ce
que l'on lira là-bas. Une entrée dit ce qui change **pour qui s'en sert** ; le
détail technique reste dans le message de commit.

Publier une version : `pnpm release patch|minor|major` depuis `app/` (voir
`outils/version.mjs`).

## [Non publié]

## [1.2.0] — 2026-12-31

### Ajouté

- **D'autres méthodes de travail**, classées par problème, dans la note
  « Méthode de travail » des nouveaux coffres et sur la page du site :
  négocier ce qu'on accepte (MoSCoW), rendre son travail visible (registre
  RAID, statut tricolore, principe de la pyramide), faire décider (DACI),
  résoudre un problème qui revient (5 pourquoi, A3), protéger son temps.
- **« Demandé par » sur une action**, et sur le tableau de bord les actions
  ouvertes regroupées par demandeur : quand deux demandes se télescopent,
  l'arbitrage revient à qui les a faites. Le champ s'écrit `demandePar` dans
  la note.
- **Une couleur par sujet actif** sur le tableau de bord : rouge si l'échéance
  ou une action est dépassée, orange si l'échéance approche avec du travail
  restant, si une attente dure depuis plus de deux semaines, si rien n'est
  prévu ou si rien n'a bougé depuis un mois, vert sinon. Calculée à partir des
  champs existants, sans rien saisir de plus ; le survol donne les raisons.
- **Une étape « Réunions sans suite » dans la revue** : les réunions des deux
  dernières semaines qui n'ont produit ni action, ni décision, ni tâche dans
  leur compte rendu. On en tire une action, ou on constate qu'il n'y avait rien
  à en tirer (étiquette `sans-suite`).
- **Un critère de fin sur un sujet** (`critereDeFin`) : ce qui dira qu'il est
  terminé, à écrire à l'ouverture. Un sujet actif qui n'en a pas le montre,
  « À renseigner ».
- **La méthode de travail dans un coffre existant** : la commande « Ajouter la
  méthode de travail au coffre » (⇧⌘P) dépose la note « Méthode de travail » et
  le modèle de compte rendu, sans rien écraser, et sans le modèle si le coffre a
  déjà le sien pour les réunions.

## [1.1.0] — 2026-12-31

### Ajouté

- **Une méthode de travail, dans chaque nouveau coffre.** La note « Méthode de
  travail » explique comment capturer, limiter les sujets ouverts, dater les
  actions, écrire les décisions et tenir des réunions utiles. Elle cite les
  méthodes d'où viennent ces pratiques (GTD, Kanban, ADR…). On la retrouve aussi
  sur le site, page « Méthode de travail ».
- **Un modèle de compte rendu qui fait produire la réunion** : objectif et type
  de réunion, décisions et qui les a prises, actions avec qui, quoi et pour
  quand, points ouverts.

- **Une note montre ce qui lui manque.** En tête de ses propriétés, les champs
  qui définissent son type : statut, sujet et échéance d'une action, date et
  participants d'une réunion… Un champ attendu mais vide reste visible, signalé
  « À renseigner », là où il se corrige. Une action terminée ne réclame plus
  d'échéance, et une action n'attend quelqu'un que si elle est « en attente ».
  Les autres champs vides sont repliés derrière « + n champs vides ».
- **Les liens morts de tout le coffre**, dans Entretien : regroupés par note
  disparue, la plus citée d'abord, avec un clic vers chaque note qui les
  contient.

### Corrigé

- Un lien court comme `[[refonte]]`, tel qu'Obsidian l'écrit pour
  `projets/refonte.md`, n'est plus signalé comme mort. Un lien vers une pièce
  jointe (`![[schema.png]]`) non plus.

## [1.0.0] — 2026-12-30

### Ajouté

- **Un plugin Obsidian accompagne l'application** (dossier `obsidian/`), sur le
  même coffre et le même domaine. Création typée avec limite de sujets,
  réunions enregistrées, transcrites et extraites, cellules, blocs de requête,
  tableau de bord en vues de Bases (indicateurs, Gantt, décisions), revue,
  capture rapide, recherche par le sens, entretien du coffre, journal et
  annulation, export Word. Les actions passent par TaskNotes.
- **Installation par Homebrew** sur macOS, Apple Silicon ou Intel :
  `brew install --cask t2ym5u/cairn/cairn`.
- **Dans le plugin, tout bloc ` ```js ` ou ` ```ts ` s'exécute**, comme avec
  Execute Code : plus besoin d'écrire `run`. Le code reste enfermé dans Deno,
  sans disque ni réseau.
- **Données de démonstration dans le plugin**, et une « Visite guidée » dans le
  coffre de démarrage qui passe chaque fonctionnalité en revue.
- **Des commandes dans « Aller à ».** Tapez `>`, ou ouvrez-le par ⇧⌘P :
  aller à une vue, ouvrir les réglages ou les nouveautés, plier un panneau,
  annuler la dernière opération, formater la note ouverte, et activer ou
  désactiver chaque fonctionnalité.

### Modifié

- **Les réglages de chaque fonctionnalité sont déclarés par elle**, et la
  page des réglages les dessine. Le journal des opérations et la recherche
  sémantique rejoignent leur fonctionnalité ; la recherche sémantique avait
  deux cases d'activation, elle n'en a plus qu'une.
- **Une fonctionnalité éteinte montre ses blocs comme du code**, tels qu'ils
  sont écrits : un bloc `hub` désactivé affichait jusqu'ici sa requête
  convertie en JSON.
- **L'extraction par Claude passe à Claude Opus 5.5**, avec un effort élevé,
  comme dans le plugin.
- **Composants à jour** : éditeur par blocs, diagrammes (Mermaid 13), Tauri et
  ses greffons, outils de compilation et de test.

### Corrigé

- **Un sujet écrit en lien** (`projet: ["[[refonte]]"]`, comme le font le plugin
  et TaskNotes) **est reconnu** : l'action compte dans son sujet, et le lien est
  réécrit tel quel. Avant, elle n'était rattachée à rien, et la première
  sauvegarde transformait la liste en texte.
- **Dans l'interface anglaise, la barre du haut restait en français** :
  « Précédent », « Suivant », « Aller à », et les messages d'erreur de la
  bannière.
- **Une annulation refusée parce que la note avait changé** affichait
  `journal.refusal.perime` au lieu d'une phrase.
- Le chemin par défaut du modèle whisper était présenté par « Vide : » même
  dans l'interface anglaise.
- Dans le plugin, en Aperçu en direct, l'icône « Modifier le bloc » d'Obsidian
  recouvrait le bouton « Exécuter » d'une cellule.

## [0.1.0] — 2026-10-29

### Ajouté

- **Une fenêtre « Nouveautés »**, qui s'ouvre une fois après chaque mise à jour
  et se rouvre depuis les réglages, où la version installée est affichée. Elle
  lit ce journal-ci.
- **Rattacher en masse.** Dans la barre latérale, ⌘-clic coche une note,
  ⇧-clic une plage, ⌘-clic sur un en-tête tout le groupe ; puis un sujet ou une
  échéance pour toute la sélection. Une réunion reçoit le sujet en plus des
  siens, ce qui ne porte pas le champ est compté plutôt que forcé, et
  l'annulation épargne les notes retouchées depuis.
- **Sélectionner par critère** : « sans sujet » et « sans échéance » dans la
  recherche avancée, avec des cases à cocher et « Tout sélectionner » — et
  `sans: projet | echeance` dans les blocs `hub`.
- **Un panneau de droite** (⌥⌘B) : le plan de la note, ses rétroliens et les
  notes proches. Le plan emmène au titre, quel que soit le mode ouvert.
- **`liens:`** sur toute note : des adresses ou des chemins, nommés, édités dans
  les propriétés et ouverts en un clic depuis des pastilles sous le titre.
- Un test qui lie chaque prop passée à une prop déclarée, comme le test existant
  sur les `ref=""`.
- Un troisième filet d'internationalisation : **une moustache n'affiche pas de
  prose**. Les deux filets existants écartaient `{{ … }}` comme « du code, pas
  du texte affiché » — moitié vrai, et l'autre moitié exactement à l'envers.
- 789 → 859 tests.

### Corrigé

- **Trois props ne se liaient à rien.** `:view-active` sur un composant qui
  déclare `vueActive`, `:unite` sur `unit`, `:tout` sur `whole` — des restes du
  passage à l'anglais. Vue remet l'attribut non réclamé à l'élément racine et
  `vue-tsc` l'autorise pour cette raison même : la barre latérale ne marquait
  jamais la vue ouverte, le tableau de bord n'écrivait pas le « j » après l'âge
  moyen des actions, et la case « sujets clos » du Gantt ne dessinait rien.
- **Treize libellés restaient en français dans l'interface anglaise**, répartis
  sur huit écrans : « Enregistrer », « Arrêter », « Extraire », « Extraction… »,
  « Renommer », « Fusionner », « Recherche… », « {n} résultats », « Claire »,
  « Sombre », « aucune action », « adaptateur factice », et la phrase entière de
  la capture rapide.
- **La barre du haut ne tenait pas dans sa propre fenêtre.** `minWidth` vaut
  720 px ; la barre portait quinze contrôles dans une rangée sans passage à la
  ligne, presque tous `shrink-0`. À cette largeur, le bouton des réglages et la
  pastille sortaient par la droite, hors d'atteinte.
- **`⌘[` `⌘]` `⌘←` `⌘→` étaient pris, pas partagés.** Un raccourci de fenêtre se
  déclenche après celui qui avait le focus, et les deux éditeurs n'arrêtent pas
  l'événement. Milkdown lie `⌘[` et `⌘]` à sortir et rentrer un élément de
  liste : dans l'éditeur par blocs — le mode par défaut — indenter une liste
  remontait aussi l'historique. Pire pour `⌘←` et `⌘→`, que rien dans
  l'application ne réclame : le `preventDefault()` de la navigation annulait le
  déplacement natif du curseur dans **tous** les champs.
- Quatre chemins de fichiers morts dans `app/README.md`, eux aussi laissés par
  le passage à l'anglais.
- **Ouvrir un fichier dans son application native n'avait jamais marché** : le
  chemin sous le titre, « Finder », l'audio d'une réunion, le dépôt d'un sujet.
  L'échec était silencieux ; il s'affiche désormais dans la bannière.
- Un champ connu écrit sous une forme inattendue (`variables:` en liste) était
  effacé à la première sauvegarde. Il est gardé tel quel.
- L'intitulé d'un jalon mesurait dix pixels, la date prenant toute la ligne ;
  de même pour la valeur d'une variable et l'adresse d'un lien.
- Le résumé du jour affichait « depuis {jours} jours » au lieu du nombre.
- L'éditeur par blocs ne défilait pas jusqu'au titre ou au diagnostic visé.
- Ajouter un coffre par le sélecteur gardait l'historique ← → de l'ancien, qui
  y renvoyait.

### Modifié

- **La barre du haut est en trois zones** : se déplacer, où l'on est, ce qu'on
  fait. Elle passe à la ligne plutôt que de déborder. La pastille « Tauri »,
  affichée à chaque lancement sans rien dire, disparaît ; seul « adaptateur
  factice » demeure. Le chemin du coffre ne s'affiche plus à côté du sélecteur
  qui porte déjà son nom.
- **Tags et domaines passent dans « Entretien ».** Renommer un tag partout,
  fusionner deux domaines, répartir un domaine en trois sont des réécritures sur
  tout le coffre, du même ordre que l'archivage — pas des gestes qu'on fait en
  écrivant une note.
- **Un panneau se ferme comme tous les panneaux** : Échap, ou un clic à côté.
  Les quatre panneaux de la barre ne se fermaient qu'en repressant leur propre
  bouton, donc deux pouvaient se superposer et rester posés sur la page.
