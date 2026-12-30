# Cairn pour Obsidian

Le plugin issu de l'[ADR-0018](../ADR/0018-cairn-devient-un-plugin-obsidian.md) :
Obsidian édite, Bases affiche, et Cairn apporte ce que personne d'autre ne fait.

Depuis l'[ADR-0019](../ADR/0019-cairn-redevient-une-application.md), l'application
de bureau est la forme principale de Cairn. Le plugin la suit au mieux, par le
domaine partagé : ce qui change dans `app/src/domain` change ici aussi.

## Essayer

```sh
pnpm install
pnpm install-vault          # construit, puis installe dans coffre-demarrage/
```

Ouvrir `coffre-demarrage/` dans Obsidian (« Ouvrir un dossier comme coffre »),
accepter les plugins communautaires, puis lire `Bienvenue.md`.

Pour un autre coffre : `node install.mjs ~/chemin/du/coffre`.

## Ce qui est porté

| Fonctionnalité | Commande / forme |
|---|---|
| Création typée, **refus** au-delà de la limite de sujets | « Cairn : nouvelle entité », bouton ⊞ |
| Signaux (résumé du jour + sujets en trop) | barre d'état, « Cairn : résumé du jour » |
| Enregistrement micro + son système (BlackHole) | « Cairn : enregistrer une réunion », bouton micro |
| Diarisation sherpa-onnx, facultative — qui a dit quoi ; en cas d'échec, la transcription est gardée | réglage « Identifier les intervenants » |
| Transcription whisper.cpp, en local | « Cairn : transcrire la réunion » — lancée seule après un enregistrement |
| Extraction actions / décisions (Ollama ou Claude), relue avant création | « Cairn : extraire actions et décisions » |
| Cellules : tout bloc ` ```ts ` / ` ```js ` (et ` ```ts run ` de l'app), Deno sans permissions, `vars` entre cellules | bouton « Exécuter » sur le bloc ; ` ```typescript ` pour du code sans bouton |
| Données de démonstration, datées autour d'aujourd'hui, et leur retrait à la corbeille | « Cairn : ajouter / retirer les données de démonstration » |
| `open <fichier>`, `code <dossier>` | ` ```sh run `, ou « Cairn : lancer une commande » |
| Tableau de bord | `coffre-demarrage/tableau-de-bord.base` (Bases natif) |
| **Revue** pas à pas (captures, notes en vrac, actions sans date, attentes, sujets qui dorment, sujets en trop), rappelée par la barre d'état | « Cairn : revue », bouton ✓ |
| **Capture rapide**, rangée dans `inbox/` et triée à la revue | « Cairn : capture rapide », ou `obsidian://cairn-capture?text=…` depuis Raycast ou Raccourcis |
| Blocs ` ```hub ` (table, liste, compteur, barres, kanban, calendrier, chronologie, Gantt) et requêtes `/* hub */` en tête de cellule | même format que l'app ; voir `notes/requetes.md` |
| **Recherche par le sens** (vecteurs Ollama, en local), notes proches de la note ouverte | « Cairn : chercher par le sens », « notes proches de celle-ci » ; l'index se met à jour à chaque recherche |
| **Entretien** : archiver sous `archive/` ce qui est réglé depuis 180 jours, pièces jointes que rien ne cite (vers la corbeille du système) | « Cairn : entretien du coffre » |
| **Journal des opérations** et annulation de la dernière (extraction, archivage), refusée si le coffre a changé depuis | « Cairn : journal des opérations », « annuler la dernière opération » |
| **Export Word** d'une note, d'un dossier ou d'une sélection, blocs `hub` remplacés par leur résultat, rangé dans `_exports/` | « Cairn : exporter en Word », clic droit dans l'explorateur |
| **Écran d'accueil** : ce que Cairn trouve sur la machine, et comment obtenir le reste | au premier lancement, puis « Cairn : vérifier l'installation » |
| Vues de Bases **Indicateurs Cairn**, **Décisions Cairn** et **Gantt** | à choisir dans n'importe quelle base ; le filtre de la base décide des notes |
| Actions dans **TaskNotes** 4.15.0 (liste, kanban, calendrier, récurrence, ICS) | préréglé sur les champs de Cairn, installé par `install.mjs` |
| Sujet écrit en lien (`projet: ["[[refonte]]"]`), comme TaskNotes | résolu à la lecture, réécrit intact |

## Ce qui n'est pas porté, et pourquoi

Obsidian le fait déjà : l'éditeur, les onglets, l'historique, « Aller à »,
le renommage avec réécriture des liens, les thèmes et polices, Mermaid, les
pièces jointes, l'export PDF, les coffres multiples, le plan et les rétroliens.
TaskNotes fait la récurrence, le calendrier et l'abonnement iCal.

Laissé de côté : le rattachement en masse (TaskNotes et les propriétés
d'Obsidian couvrent l'essentiel), la gestion des tags et domaines à l'échelle
du coffre (Obsidian renomme un tag depuis son panneau), la fenêtre
« Nouveautés ».

## TaskNotes et Cairn

TaskNotes écrit dans les champs de Cairn : `titre`, `statut`, `echeance`,
`debut` (sa date planifiée) et `projet`. Les statuts sont ceux de Cairn
(`a-faire`, `en-cours`, `en-attente`, `fait`, `annule`). Une action est une
note `type: action`, rangée dans `actions/`.

Deux écarts assumés :

- **la récurrence appartient à TaskNotes** (règle iCal dans `recurrence`) ; les
  cadences de l'application (`hebdomadaire`…) ne sont pas lues par TaskNotes ;
- ses champs propres (`priority`, `dateCreated`, `timeEntries`…) restent sous
  leur nom anglais : Cairn les garde sans y toucher.

Un coffre qui a déjà un réglage TaskNotes le garde : `install.mjs` n'écrit
`data.json` que s'il n'existe pas.

L'application Tauri, elle, lit encore `projet` comme un chemin : un sujet écrit
en lien par le plugin ou TaskNotes n'y est pas reconnu. C'est un écart à
corriger côté application (ADR-0019, voir la ROADMAP).

## Organisation

```
src/
  core.ts        seule porte vers le domaine partagé (../app/src) — tenu par boundary.test.ts
  main.ts        enregistrement des commandes, blocs, barre d'état
  store.ts       le coffre lu et écrit en entités typées (toEntity / toFile de l'app)
  references.ts  sujets écrits en lien : résolus à la lecture, réécrits intacts
  creation.ts    création typée et refus
  signals.ts     résumé du jour, sujets en trop
  views.ts       vues de Bases : indicateurs (kpi.ts), Gantt (gantt.ts)
  review.ts      la revue, étape par étape (review.ts du domaine)
  query.ts       un Criterion évalué en mémoire, règle pour règle comme le SQL de l'app
  hub.ts         blocs ```hub, rendus avec les vues du domaine
  capture.ts     capture rapide, commande et lien obsidian://
  welcome.ts     écran d'accueil, vérifications injectables (testées sans machine)
  semantic.ts    recherche par le sens, vecteurs hors du coffre
  housekeeping.ts  archivage et pièces jointes orphelines
  journal.ts     journal des opérations et annulation
  export.ts      export Word
  node/datadir.ts  ~/Library/Application Support/Cairn/coffres/<coffre>/ : journal et vecteurs
  cells.ts       cellules ts/js/sh
  commands.ts    découpage des lignes de commande, liste blanche — sans shell
  meeting/       enregistrement, transcription, extraction, relecture
  node/process.ts  lancement de programmes, PATH Homebrew
```

Pendant la transition, le domaine est lu directement dans `../app/src` et ses
paquets dans `../app/node_modules` : une règle corrigée l'est pour les deux.

## Vérifier

```sh
pnpm typecheck && pnpm test && ../app/node_modules/.bin/biome check .
```

Le test `deno.test.ts` lance le vrai Deno ; il est ignoré si Deno est absent.
