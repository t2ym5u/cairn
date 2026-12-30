# AGENTS.md — Cairn

Cairn est une application de bureau **locale et mono-utilisateur** (Tauri 2, Vue 3,
TypeScript) pour suivre ses sujets, actions, réunions et notes, et en tirer des
indicateurs. Un plugin Obsidian ouvre le même coffre avec le même domaine ;
l'application est la forme principale (ADR-0019). Dépôt **public** :
`t2ym5u/cairn`, site sur GitHub Pages (`docs/`).

Le parti pris du produit : **la structure est portée par le modèle de données, pas par
la discipline de l'utilisateur.** Vision complète : `docs/dev/VISION.md`.

## Non négociable

- **Aucun nom de client ni de l'employeur**, ni dans un fichier, ni dans un message de
  commit. Le dépôt est public et son historique a été réécrit pour les retirer ; les
  exemples utilisent des noms inventés (`ORS`, `nova`, `crm`).
- **Le coffre Markdown est la vérité** (ADR-0001) : SQLite n'est qu'un index
  reconstructible, Obsidian doit continuer d'ouvrir le coffre, et une note réécrite
  garde les champs de frontmatter qu'on ne lui connaît pas.
- **Un seul format de coffre pour l'application et le plugin** (ADR-0019) : ce que
  l'un écrit, l'autre doit le lire. Le format reste en français (`titre`, `statut`,
  `projets/`) : l'utilisateur l'écrit à la main (ADR-0015).
- **100 % local** : pas de serveur, pas de compte, pas de synchronisation. Seul flux
  sortant admis : l'API Claude, en option, pour l'extraction.
- **Le modèle refuse** : la limite de sujets ouverts et les champs obligatoires ne
  s'affaiblissent pas pour simplifier une interface. Dans le plugin, les refus sont
  des signaux (ADR-0018).
- **Aucun Rust applicatif** (ADR-0005) : `src-tauri/` ne fait qu'enregistrer des
  greffons.
- La clé du Trousseau reste `personal-hub` : la renommer obligerait à recréer
  l'entrée existante.

## 1. Organisation

| Dossier | Rôle | Tests |
| --- | --- | --- |
| `app/` | l'application : Vue, domaine, ports, adaptateurs | `pnpm test` (Vitest) |
| `app/src-tauri/` | coquille Tauri, capacités, aucun code métier | `cargo check` |
| `obsidian/` | le plugin ; lit le domaine dans `app/src` via `src/core.ts` | `pnpm test` |
| `outils/` | `version.mjs`, le script de publication | — |
| `ADR/` | les décisions, avec leurs raisons | — |
| `docs/` | site GitHub Pages (`index.html`), `TO_DECIDE.md`, `dev/` | — |
| `marque/` | logo et icônes | — |

Une seule branche, `main`. L'intégration continue (`.github/workflows/ci.yml`) lance
lint, types et tests des deux dossiers à chaque envoi.

## 2. Workflow

- **Début** : lire `ROADMAP.md` (ce qui est ouvert) et `docs/TO_DECIDE.md`.
- **Pendant** : un test par règle de domaine, à côté du fichier (`x.ts` → `x.test.ts`).
  Le domaine se teste sans Tauri ni navigateur.
- **Avant « terminé »**, dans l'ordre, depuis `app/` :
  ```bash
  pnpm test        # 870+ tests ; Node 24 requis (node:sqlite)
  pnpm typecheck   # vue-tsc
  pnpm lint        # Biome, gabarits Vue compris
  pnpm build       # seul à voir une balise mal fermée dans un .vue
  pnpm test:e2e    # Playwright, si l'interface a changé ; lance pnpm dev
  ```
  Si `app/src/domain`, `app/src/features` ou `obsidian/` a changé, aussi depuis
  `obsidian/` : `pnpm test`, `pnpm typecheck`, `pnpm lint`. Si `Cargo.toml` ou une
  capacité a changé : `cargo check` dans `app/src-tauri/`.
- **Fin** : une entrée sous `## [Non publié]` de `CHANGELOG.md` pour toute avancée
  visible, écrite pour qui se sert de l'application (la fenêtre « Nouveautés »
  l'affiche telle quelle) ; le détail technique va dans le message de commit. Un piège
  rencontré va dans `docs/dev/PITFALLS.md`.

### Vérifier dans le navigateur

Environnement : `pnpm dev` dans `app/` (Vite, `http://localhost:1420`, port fixé pour Tauri). Hors Tauri,
l'application retombe sur l'adaptateur factice amorcé avec des notes d'exemple : ni
Rust ni coffre réel. La fenêtre « Nouveautés » s'ouvre au premier chargement.

- **L'agent DOIT** : travailler dans son propre onglet et le fermer à la fin ;
  contrôler bureau (≥ 1280 px), console sans erreur nouvelle, thèmes clair et sombre,
  interface française et anglaise quand un texte change ; dire ce qui n'a pas pu être
  vu (application native, son système, Trousseau, coffre réel).
- **L'agent PEUT, sans demander** (localhost) : naviguer, cliquer, saisir,
  redimensionner, capturer, lire console et réseau, exécuter du JavaScript pour
  inspecter ; modifier les notes d'exemple (elles sont en mémoire).
- **L'agent DOIT demander avant** : de lancer l'application native sur un vrai
  coffre ; tout appel à l'API Claude (il coûte et demande la clé) ; toute action hors
  du navigateur.

Une montée de version qui touche au rendu (Milkdown, Mermaid, CodeMirror) se vérifie
à l'écran : les tests d'interface (`app/e2e/`) couvrent les parcours, pas le rendu.

## 3. Commandes

```bash
cd app
pnpm install
pnpm dev          # interface dans le navigateur, adaptateur factice
pnpm tauri dev    # application native (Rust requis pour compiler)
pnpm format       # Biome en écriture
pnpm release patch|minor|major   # publie : voir CONTRIBUTING.md

cd obsidian
pnpm install-vault   # construit et installe dans coffre-demarrage/
```

## 4. Règles du projet

- **Langue** : code, commentaires, titres de tests et clés d'interface en anglais ;
  catalogues `i18n/` en français et en anglais ; format du coffre et docs en français.
- **Couches** (tenues par `app/src/architecture.test.ts`) : aucun `@tauri-apps/*`
  hors des adaptateurs ; le domaine ne connaît ni interface ni adaptateur ; une
  fonctionnalité n'atteint le noyau que par `features/api.ts` (pur) et
  `features/ui-api.ts`, et se déclare dans `features/index.ts` (ADR-0013, ADR-0017).
- **Les données ne se lisent que par un `Criterion` déclaratif** (ADR-0006), jamais
  par du SQL écrit à la main hors de l'adaptateur.
- **Interface** : aucune prose dans une moustache `{{ }}` ni en dur dans un gabarit,
  tout passe par `t('…')` ; chaque `v-html` porte un commentaire `<!-- v-html : … -->`
  qui dit pourquoi c'est sûr (`templates.test.ts`, `i18n.test.ts`).
- **Le plugin** n'importe le domaine que par `obsidian/src/core.ts`, et seulement des
  modules purs (`obsidian/test/boundary.test.ts`).
- **Dépendances** : les paquets d'une même famille (`@milkdown/*`, `@tauri-apps/*` et
  leurs crates) se montent ensemble, dans la même plage.

## 5. Carte de la documentation

| Fichier | Quand le lire |
| --- | --- |
| `docs/dev/ARCHITECTURE.md` | avant de toucher aux couches, aux ports ou au plugin |
| `docs/dev/PITFALLS.md` | avant une montée de version, un raccourci clavier, un gabarit Vue ou une capacité Tauri |
| `docs/dev/VISION.md` | avant d'ajouter une fonctionnalité : périmètre, contraintes, indicateurs |
| `CONTRIBUTING.md` | installation, conventions de commit, publication |
| `ADR/` | avant de revenir sur une décision |
| `ROADMAP.md` | ce qui est ouvert, ce qui est écarté et pourquoi |
| `obsidian/README.md` | ce que le plugin porte, et ses écarts avec l'application |
