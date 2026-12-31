# Architecture

Comment le code est rangé, et pourquoi. Les règles marquées « testé » cassent un test
si on les enfreint.

## Vue d'ensemble

```
coffre/ (Markdown + frontmatter, versionné en Git)  ← la vérité (ADR-0001)
   │
   ├── app/        application Tauri : Vue 3 + TypeScript, index SQLite reconstructible
   │     └── src-tauri/   coquille Rust, greffons seulement (ADR-0005)
   │
   └── obsidian/   plugin : Obsidian édite, Bases affiche, TaskNotes gère les actions
                   lit le domaine de l'application par src/core.ts
```

L'application est la forme principale ; le plugin suit au mieux par le domaine partagé
(ADR-0019).

## La pile

| Couche | Choix | Licence |
| --- | --- | --- |
| Application | Tauri 2 (coquille Rust, front webview) | MIT / Apache 2.0 |
| Front | Vue 3, TypeScript, Vite, Tailwind 4 | MIT |
| Éditeurs | Milkdown (par blocs, ADR-0009), CodeMirror 6 (source) | MIT |
| Index | SQLite et FTS5 via `tauri-plugin-sql` | domaine public |
| Recherche sémantique | vecteurs Ollama, cosinus en TypeScript | — |
| Audio | `getUserMedia`, `MediaRecorder`, BlackHole pour le son système | MIT |
| Transcription | whisper.cpp, accéléré Metal (ADR-0008) | MIT |
| Diarisation | sherpa-onnx, facultative | Apache 2.0 |
| Cellules | Deno, permissions refusées par défaut (ADR-0003) | MIT |
| Extraction | Ollama ou API Claude, derrière un port (ADR-0004) | MIT / Apache 2.0 (SDK) |
| Diagrammes | Mermaid | MIT |
| Lint et format | Biome | MIT |

## L'application (`app/src/`)

| Dossier | Contenu | Peut importer |
| --- | --- | --- |
| `domain/` | règles pures : entités, frontmatter, indicateurs, requêtes, réglages | rien d'autre que `domain/` |
| `ports/` | interfaces vers l'extérieur (`index.ts`) | `domain/` |
| `adapters/tauri/` | implémentations réelles : coffre, index SQLite, shell | `@tauri-apps/*`, ports |
| `adapters/mock/` | coffre en mémoire, notes d'exemple : `pnpm dev` sans Rust | ports |
| `features/` | une fonctionnalité par dossier (voir plus bas) | `features/api.ts`, `features/ui-api.ts` |
| `ui/` | composants Vue du noyau, éditeurs Milkdown et CodeMirror | tout sauf `@tauri-apps/*` |
| `i18n/` | catalogues du noyau, `fr.ts` et `en.ts` | — |
| `seed/` | notes d'exemple, en français et en anglais | — |

`App.vue` possède l'état du coffre ouvert (notes, onglets, chemin d'écriture) et
assemble le reste ; ce qui tient seul vit dans `ui/app/`, un composable par
bloc :

| Fichier | Rôle |
| --- | --- |
| `vault-state.ts` | l'état partagé (`VaultState`), `persist()` et `drop()` |
| `navigation.ts` | la piste précédent / suivant |
| `palette.ts` | la palette de commandes et les raccourcis de la fenêtre |
| `vault-gestures.ts` | renommer, déplacer, gestes de masse, suppression, annulation, entretien |
| `onboarding.ts` | l'écran d'accueil |
| `project-limit.ts` | le refus au-delà de la limite de sujets |
| `calendars.ts` | les calendriers et la date du jour |
| `whats-new.ts`, `window-contributions.ts` | « Nouveautés », raccourcis globaux des fonctionnalités |

La barre du haut est `ui/TopBar.vue`, sans état : chaque geste remonte à `App.vue`.
Une note s'affiche dans `ui/NoteView.vue`, qui garde le brouillon, la sauvegarde
différée et les éditeurs ; ses morceaux sans logique d'édition vivent dans
`ui/note/` (en-tête et menu, renommage, confirmation de suppression, dépôt de code,
rétroliens).

`CaptureApp.vue` est la fenêtre de capture rapide.

### Les ports

Le front ne parle **jamais** directement à Tauri : il parle à des interfaces dont
l'adaptateur Tauri est une implémentation parmi d'autres (ADR-0002). Aucun
`@tauri-apps/*` hors des adaptateurs (testé).

`VaultPort`, `IndexPort`, `AudioPort`, `TranscriberPort`, `ExtractorPort`, `ShellPort`,
`RunnerPort`, `CapturePort`, `CalendarPort`, `DiarizerPort`, `EmbedderPort`,
`JournalPort`.

Le gain : l'interface et le domaine se testent sur un adaptateur factice, sans Rust ni
webview, et `pnpm dev` tourne dans un navigateur.

### Noyau et fonctionnalités

Deux découpages (ADR-0013) : par couche dans le noyau, par fonctionnalité au-dessus.
Chaque dossier de `features/` porte son domaine, ses adaptateurs, son interface et ses
messages :

`audio`, `banner`, `calendar`, `cells`, `diagrams`, `export`, `extraction`,
`formatting`, `housekeeping`, `hub`, `journal`, `quick-capture`, `recurrence`,
`review`, `semantic`, `transcription`.

Le contrat (ADR-0017) :

- une fonctionnalité se déclare dans `features/index.ts` (`FEATURES`) avec un
  manifeste : libellé, description, clé d'activation, permissions, réglages ;
- elle contribue par des emplacements : blocs de code (` ```hub `, ` ```mermaid `,
  ` ```ts run `), fenêtre, réglages, commandes de la palette ;
- elle n'atteint le noyau que par `features/api.ts` (pur) et `features/ui-api.ts` ;
  son `domain/` n'utilise que la moitié pure (testé) ;
- tout dossier de `features/` est enregistré, et seulement eux (testé).

Pas de greffons tiers : un code externe chargé demanderait une API versionnée, un bac
à sable et une politique de confiance — un autre produit.

### Les données

- **Lecture** : toujours par un `Criterion` déclaratif (`domain/criterion.ts`,
  ADR-0006), traduit en SQL par l'adaptateur (`adapters/tauri/sql.ts`) et rejoué en
  mémoire par l'adaptateur factice. Un test oblige les deux à répondre pareil.
- **Index** : SQLite via `tauri-plugin-sql`, avec FTS5 (`remove_diacritics`) pour le
  plein texte. Il se reconstruit depuis le coffre, d'où l'absence de transactions
  tolérée (voir `PITFALLS.md`). Mesuré : ~220 ms pour reconstruire 5 000 notes.
- **Recherche sémantique** : vecteurs calculés par Ollama, stockés en BLOB, cosinus en
  TypeScript. `sqlite-vec` est exclu : `plugin-sql` ne charge pas d'extension, et
  l'y forcer demanderait du Rust.
- **Écriture** : `domain/frontmatter.ts` découpe et recompose une note ; les clés
  inconnues du modèle repartent telles quelles (`extra`).

### Processus externes

Deno (cellules, permissions refusées par défaut, ADR-0003), whisper.cpp (transcription
locale, ADR-0008), sherpa-onnx (diarisation facultative). Le chemin de l'exécutable
est figé dans les capacités pour verrouiller les arguments : deux opérations ne
tournent pas en parallèle. L'audio passe par `getUserMedia`, BlackHole pour le son
système, et se convertit par l'API Web Audio, sans ffmpeg.

### Sécurité

- CSP `default-src 'self'` : aucune page tierce ne s'affiche dans l'application.
- Capacités Tauri énumérées (`src-tauri/capabilities/default.json`) : hôtes HTTP
  nommés (API Claude, Ollama local, calendriers Google et Outlook), chemins ouverts
  par `opener`, programmes lancés.
- Clé d'API dans le Trousseau macOS (service `personal-hub`, compte `anthropic`),
  jamais dans le coffre ni dans les réglages.
- Mermaid tourne en `securityLevel: 'strict'` ; chaque `v-html` est justifié dans le
  gabarit (testé).

## Le plugin (`obsidian/src/`)

- `core.ts` est la **seule** porte vers `app/src`, et ne réexporte que des modules
  purs (testé par `test/boundary.test.ts`). Le jour où le domaine sortira dans un
  paquet partagé, c'est le seul fichier dont les chemins changent.
- Les paquets viennent de `app/node_modules` (voir `vitest.config.ts`,
  `esbuild.config.mjs`) : installer `app/` d'abord.
- `meeting/` : enregistrement, transcription, extraction, relecture.
- `node/` : processus et dossier de données, côté Electron.
- Les vues sont des vues de Bases (`registerBasesView`) ; les actions sont gérées par
  TaskNotes, réglé sur les champs de Cairn par `install.mjs`.
- Le rendu des blocs `hub` est écrit une seconde fois (`hub.ts`) : la requête et la
  mise en forme sont partagées, pas le DOM.

## Les tests

- **Domaine** : fonctions pures, testées à côté de leur fichier.
- **Adaptateurs** : `SqliteIndex` sur du vrai SQLite (`node:sqlite`, Node 24),
  `TauriVault` sur un système de fichiers en mémoire.
- **Règles produit** : `architecture.test.ts` (couches, références de gabarit, props),
  `templates.test.ts` (`v-html`, gabarits), `i18n.test.ts` (clés mortes ou
  manquantes, prose hors catalogue), `changelog.test.ts` (numéros de version alignés).
- **Interface** : Playwright (`app/e2e/`), dans Chromium, contre `pnpm dev` et ses
  notes d'exemple — naviguer, la palette, créer une note, un geste sur tout le
  coffre et son annulation, la langue de la barre du haut. Aucun composant n'est
  monté isolément ; l'apparence se vérifie dans le navigateur (`AGENTS.md`).
