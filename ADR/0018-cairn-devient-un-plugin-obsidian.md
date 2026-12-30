# 0018. Cairn devient un plugin Obsidian, et les refus deviennent des signaux

- **Statut** : remplacé par ADR-0019
- **Date** : 2026-11-02
- **Portée** : personal-hub

## Contexte

ADR-0016 a étudié l'option « plugin Obsidian » le 28/10 et ne l'a pas retenue,
pour une raison principale : un plugin ne peut pas refuser. Il listait quatre
signaux de réouverture ; aucun n'est déclenché — l'éditeur pèse 32 commits sur
115 ce trimestre (28 %, seuil à 50 %), le refus de `domain/creation.ts` tient,
l'API n'a toujours pas de crochet avant écriture (vérifié ci-dessous), et la
licence n'a pas bougé.

La question est rouverte pour une autre raison, que l'ADR-0016 ne mesurait
pas : **une préférence assumée de l'utilisateur.** Obsidian est un outil
reconnu, et réécrire un éditeur, des onglets, une recherche, un renommage et un
système de thèmes pour prendre des notes, c'est réinventer la roue. ADR-0016
écrivait « la dette d'édition reste à nous » ; l'utilisateur refuse ce coût.

L'arbitrage a été posé explicitement et accepté : **les refus fermes
deviennent des signaux visibles.** C'est le renoncement qu'ADR-0016 jugeait
rédhibitoire ; il est ici consenti, pas découvert.

Une seconde exigence encadre la forme : **au final, un outil custom et facile
à prendre en main.** Pas un assemblage de quinze plugins à configurer, ce
qu'ADR-0016 a écarté sous le nom d'option B, à juste titre.

## Vérification de l'écosystème (02/11/2026)

### API Obsidian

`obsidian.d.ts`, dernière version publiée 1.14.4 :

- `Vault.on('create' | 'modify' | 'delete' | 'rename')` — toujours **après**
  le fait. Aucun crochet avant écriture : l'obstacle 1 d'ADR-0016 est intact,
  c'est bien lui qu'on accepte.
- `registerBasesView` (depuis 1.10) : un plugin peut ajouter **ses propres
  vues aux Bases**, avec options stockées dans le fichier `.base`. Le tableau
  de bord, le Gantt et l'agenda des décisions peuvent donc être des vues de
  Bases plutôt que des vues isolées.
- `registerView`, `registerMarkdownCodeBlockProcessor`, `addCommand` : de quoi
  porter les vues, les blocs ` ```hub ` et la palette.

### Plugins candidats

État des dépôts lu sur GitHub le 02/11/2026.

| Plugin | Rôle possible | Dernier commit | Licence | Verdict |
|---|---|---|---|---|
| **TaskNotes** | actions-fichiers, récurrence, calendrier, ICS | 2026-11-01 | MIT | **retenu** — voir ci-dessous |
| Bases (natif) | requêtes, tableaux, filtres | — | Obsidian | **retenu**, remplace Dataview |
| Properties (natif) | champs typés | — | Obsidian | **retenu** |
| Templates, Daily notes (natifs) | modèles, revue | — | Obsidian | **retenus** |
| Templater | modèles scriptés | 2026-10-11 | AGPL-3.0 | inutile : la création typée est à Cairn |
| QuickAdd | capture, macros | 2026-10-30 | MIT | inutile : une commande Cairn suffit |
| Linter | formatage | 2026-10-31 | MIT | inutile : `formatting/` existe déjà |
| Tag Wrangler | renommer les tags | 2026-08-13 | ISC | facultatif — `housekeeping/` le fait |
| Omnisearch | plein texte | 2026-10-24 | GPL-3.0 | facultatif — la recherche native suffit |
| Smart Connections | sémantique | 2026-10-10 | **non OSI** | écarté — `semantic/` via Ollama reste |
| Dataview | requêtes | 2025-11-17 | MIT | écarté — figé, Bases le remplace |
| Datacore | requêtes JSX | 2026-06-22 | MIT | écarté — Bases suffit |
| Metadata Menu | champs typés | 2026-02-11 | MIT | écarté — le schéma est à Cairn |
| Meta Bind | champs dans la note | 2026-08-22 | GPL-3.0 | écarté — même raison |
| Execute Code | cellules | 2025-08-02 | MIT | écarté — 15 mois sans commit, TypeScript par `ts-node`, aucun bac à sable, sortie persistée « expérimentale » ; `cells/` (Deno, permissions refusées, ~560 lignes) reste |
| Full Calendar | agenda | 2024-11-08 | MIT | écarté — **archivé** |
| Periodic Notes | revues périodiques | 2024-08-23 | MIT | écarté — inactif |
| Day Planner | planification du jour | 2026-10-08 | MIT | hors besoin |

Plugins de réunion examinés : *Audio Transcription*, *Advanced Audio
Recorder*, *Voice Notes*, *AI Meeting Notes*, *Meeting Recorder*, *Meeting
Copilot*, *Whisper*, *Scribe*. L'offre est **éclatée et jeune** — dépôts à
0–400 étoiles, aucun ne combine enregistrement micro + système,
whisper.cpp local, diarisation, **et** extraction vers des entités typées.
Plusieurs passent par un service cloud (OpenAI, Deepgram, Claude) pour une
étape. La chaîne réunion de Cairn reste donc à nous.

### TaskNotes, le seul plugin tiers retenu

TaskNotes fait d'**une tâche un fichier Markdown à frontmatter** — exactement
le modèle `Action` — avec statut, échéance, date planifiée, projets,
contextes, récurrence, calendrier mois/semaine/jour, kanban et abonnement ICS.
Ses vues sont des `.base`, et **tous les noms de propriétés sont
configurables** : on peut le faire écrire `echeance` et `projet` plutôt que
`due` et `projects`, donc garder le format du coffre.

Il remplace trois fonctionnalités de Cairn — `recurrence/`, `calendar/` et
l'agenda — par un code plus mûr que le nôtre. C'est le cas d'école de
« ne pas réinventer la roue ».

À valider au prototype : que la correspondance de champs couvre bien
`statut` (dont « en attente de quelqu'un »), `echeance`, `debut`, `projet`,
`origine`, sans réécrire les notes existantes.

## Options envisagées

| Option | Facile à prendre en main | Roue réinventée | Refus | Licence |
|---|---|---|---|---|
| A. Statu quo Tauri (ADR-0016) | oui, une application | **l'éditeur entier** | ferme | libre |
| B. Assemblage de plugins | **non** — quinze réglages | aucune | aucun | mixte |
| C. Plugin Cairn qui porte tout | oui | ce qu'Obsidian et TaskNotes font déjà | signal | Obsidian propriétaire |
| **C′. Plugin Cairn étroit + natifs + TaskNotes** | **oui, un coffre de démarrage** | **seulement ce que personne ne fait** | **signal** | Obsidian propriétaire, reste libre |

## Décision

**Cairn devient un plugin Obsidian (option C′).** Obsidian édite, Bases
affiche, TaskNotes gère les actions, et le plugin Cairn porte ce qui fait le
produit et que personne d'autre ne fait.

### Ce que le plugin Cairn porte

| Module | Repris de | Forme dans Obsidian |
|---|---|---|
| Entités typées et création | `domain/creation.ts`, `fields.ts` | commandes « Nouveau sujet / réunion / décision / note » |
| Réunion : capture micro + système | `features/audio/` | vue latérale, `getUserMedia` (Electron) |
| Transcription whisper.cpp | `features/transcription/` | `child_process`, `isDesktopOnly` |
| Diarisation sherpa-onnx | idem | idem, facultative |
| Extraction actions / décisions | `features/extraction/` | relecture puis fichiers TaskNotes et `decision` |
| Tableau de bord, éparpillement | `domain/` indicateurs | vue de Bases (`registerBasesView`) |
| Revue périodique, inbox | `features/review/` | vue + rappel au lancement |
| Gantt | `domain/gantt.ts` | vue de Bases |
| Blocs ` ```hub ` | `features/hub/` | `registerMarkdownCodeBlockProcessor` |
| Cellules Deno, variables | `features/cells/` | `child_process` |
| Recherche sémantique | `features/semantic/` | Ollama, cosinus en TS |
| Entretien, journal, annulation | `housekeeping/`, `journal/` | vue « Entretien » |

### Ce qui est abandonné au profit d'Obsidian

L'éditeur (Milkdown, CodeMirror, aperçu), les onglets, l'historique ← →,
« Aller à », la barre latérale, le renommage avec réécriture des liens, les
thèmes et jetons, les polices, l'i18n de l'interface générale, le panneau de
droite (plan, rétroliens), Mermaid, les pièces jointes, l'ouverture native,
les coffres multiples, la fenêtre « Nouveautés ».

Et au profit de TaskNotes : `recurrence/`, `calendar/`, l'agenda.

### Les refus deviennent des signaux

Les commandes de Cairn **refusent toujours** — « Nouveau sujet » au-delà de la
limite ouvre le choix du sujet à mettre en pause, comme aujourd'hui. Mais tout
ce qui passe ailleurs est seulement **constaté** :

- un sujet actif en trop, une inbox qui grossit, une revue en retard
  apparaissent en tête du tableau de bord et dans la barre d'état ;
- la revue périodique les liste un par un, avec une action proposée ;
- rien n'est jamais défait automatiquement — « des propositions, jamais des
  gestes faits tout seuls » tient.

### Facile à prendre en main

C'est une exigence de livraison, pas un vœu :

1. **Un coffre de démarrage** : un dossier `.obsidian/` livré avec les plugins
   natifs activés, TaskNotes préinstallé et **déjà réglé** sur les noms de
   champs de Cairn, les fichiers `.base` du tableau de bord et des vues, les
   modèles. Ouvrir ce dossier dans Obsidian, c'est avoir Cairn.
2. **Un écran d'accueil** au premier lancement qui vérifie ce qui manque —
   whisper.cpp, un modèle, Deno, Ollama, BlackHole — et dit comment l'obtenir.
   Chaque manque ne désactive que sa fonctionnalité.
3. **Peu de réglages.** ADR-0014 point 3 tient plus que jamais : Obsidian
   offre déjà mille façons d'arranger ; Cairn n'en ajoute pas.

## Conséquences

### Ce qui reste valable

- **ADR-0001** : le coffre Markdown est la vérité — inchangé, et c'est ce qui
  rend la bascule possible sans migration. L'index SQLite disparaît :
  `metadataCache` et Bases le remplacent.
- **ADR-0004** (extraction à deux moteurs), **ADR-0008** (whisper.cpp),
  **ADR-0003** (Deno) : inchangés sur le fond, le sidecar Tauri devient un
  `child_process`.
- **ADR-0017** : le contrat des fonctionnalités se transpose tel quel — chaque
  module du plugin est une fonctionnalité, `api.ts` reste la seule porte vers
  le noyau.
- **ADR-0014, point 3** : on arrête d'ajouter des façons d'arranger.

### Ce qui est remplacé

- **ADR-0014, points 1 et 2** : Obsidian redevient le point d'entrée, et le
  refus n'est ferme que dans les commandes de Cairn.
- **ADR-0009** : l'éditeur par blocs est abandonné ; Obsidian édite.
- **ADR-0002, en partie** : Tauri, Tailwind et l'adaptateur Tauri disparaissent.
  La couche de ports reste — l'adaptateur Obsidian en devient une
  implémentation, et le domaine continue de se tester sans Obsidian.
- **ADR-0005** : sans objet, il n'y a plus de Rust du tout.
- **ADR-0010, ADR-0011, ADR-0016** : remplacés.

### Coûts assumés

- **Le refus n'est plus qu'un signal** hors des commandes de Cairn. C'est le
  prix explicite de cette décision.
- **L'écrivain unique disparaît** (ADR-0016, point 2). L'annulation doit
  tolérer les écritures des autres : elle compare le contenu avant de défaire,
  et épargne ce qui a changé — ce qu'elle fait déjà pour le rattachement en
  masse.
- **Obsidian est propriétaire.** Gratuit, y compris en usage commercial depuis
  février 2025, mais son éditeur fixe seul l'API. Le principe « open source »
  du `CLAUDE.md` racine est enfreint pour la plateforme, pas pour le code de
  Cairn ni pour les notes.
- **Les binaires ne sont plus embarqués.** Tauri livrait whisper.cpp et Deno
  en sidecars ; un plugin les trouve sur la machine (Homebrew). L'écran
  d'accueil compense.
- **Distribution hors boutique au départ.** Le coffre de démarrage et des
  versions GitHub suffisent pour un usage personnel ; ce que la revue de la
  boutique communautaire exige d'un plugin qui lance des processus reste à
  vérifier si la question se pose.
- **TaskNotes est une dépendance tierce.** Si le projet s'arrête, les fichiers
  restent lisibles (frontmatter) et Bases continue de les afficher ; seule
  l'ergonomie est perdue.

### Plan

1. **Prototype : la boucle réunion de bout en bout** — enregistrer, transcrire,
   extraire, relire, voir les actions dans une vue TaskNotes et le tableau de
   bord. C'est ce qu'aucun plugin ne fait ; si elle tient, le reste suit.
2. Valider la correspondance des champs TaskNotes sur le coffre réel.
3. Porter le tableau de bord et la revue en vues de Bases.
4. Porter le reste module par module, dans l'ordre du tableau de décision.
5. Pendant la bascule, l'application Tauri reste utilisable sur le même
   coffre ; elle est retirée quand le dernier module est porté.

### À revérifier

- un crochet avant écriture dans l'API d'Obsidian rendrait le refus ferme
  possible — à surveiller à chaque version majeure ;
- la licence d'Obsidian ;
- la santé de TaskNotes (commits, mainteneurs) ;
- l'offre de plugins de réunion, qui bouge vite : si l'un d'eux couvre un jour
  whisper.cpp local, diarisation et extraction, notre module devient à
  supprimer.

Sources :
[obsidian-api](https://github.com/obsidianmd/obsidian-api),
[registerBasesView](https://docs.obsidian.md/Reference/TypeScript+API/Plugin/registerBasesView),
[guide des vues de Bases](https://docs.obsidian.md/plugins/guides/bases-view),
[TaskNotes](https://github.com/callumalpass/tasknotes),
[licence Obsidian](https://obsidian.md/fr/license),
[Audio Transcription](https://community.obsidian.md/plugins/audio-transcription),
[Advanced Audio Recorder](https://community.obsidian.md/plugins/advanced-audio-recorder),
[Voice Notes](https://github.com/iahmedani/obsidian-voice-notes),
[AI Meeting Notes](https://github.com/tsheil/obsidian_plugin_AI_meeting_notes),
[Meeting Recorder](https://github.com/antoanst/obsidian-meeting-recorder),
[Meeting Copilot](https://community.obsidian.md/plugins/meeting-copilot).
