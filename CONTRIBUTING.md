# Contribuer à Cairn

Cairn est un projet personnel publié tel qu'il sert à son auteur. Les tickets et les
propositions sont bienvenus, sans promesse de délai. Avant d'écrire du code, lire
`docs/dev/VISION.md` (ce que le produit refuse d'être) et `docs/dev/ARCHITECTURE.md`.

## Installer

Outils : **Node 24** (`.nvmrc`) et **pnpm 11** (`packageManager` des `package.json`,
activé par `corepack enable`). Rust (`rustup`) seulement pour compiler l'application
native ; aucun Rust à écrire (ADR-0005).

```bash
git clone https://github.com/t2ym5u/cairn.git
cd cairn/app
pnpm install
pnpm dev          # l'interface dans le navigateur, avec des notes d'exemple
pnpm tauri dev    # l'application native
```

Le plugin Obsidian prend ses paquets dans `app/node_modules` : installer `app/`
d'abord.

```bash
cd ../obsidian
pnpm install
pnpm install-vault   # construit, puis installe dans coffre-demarrage/
```

Outils facultatifs (Deno, whisper.cpp, sherpa-onnx, BlackHole, Ollama) : voir la
section « Prérequis » du `README.md`. Chaque manque ne désactive que sa
fonctionnalité.

## Vérifier avant de proposer

Depuis `app/`, dans l'ordre :

```bash
pnpm test        # Vitest ; Node 24 requis (node:sqlite)
pnpm typecheck   # vue-tsc
pnpm lint        # Biome ; `pnpm format` corrige
pnpm build       # attrape ce que vue-tsc laisse passer dans un .vue
pnpm test:e2e    # Playwright, dans Chromium : les parcours de l'interface
```

Si le domaine ou le plugin a changé, aussi depuis `obsidian/` : `pnpm test`,
`pnpm typecheck`, `pnpm lint`. L'intégration continue lance les mêmes commandes, sauf
`pnpm build`, à chaque envoi et à chaque pull request.

Les tests d'interface (`app/e2e/*.e2e.ts`) tournent contre `pnpm dev`, sur les
notes d'exemple ; la première fois, `pnpm exec playwright install chromium`. Ils
vérifient des parcours (naviguer, créer, annuler), pas l'apparence : ce qui se
voit se regarde encore à l'écran.

## Conventions

- **Langue** : code, commentaires, titres de tests et clés d'interface en anglais ;
  textes d'interface dans `i18n/fr.ts` et `i18n/en.ts` ; format du coffre et
  documentation en français (ADR-0015).
- **Format** : Biome (`biome.json`) ; `.editorconfig` pour les autres éditeurs.
- **Couches** : voir `docs/dev/ARCHITECTURE.md`. `architecture.test.ts` refuse un
  import qui les enfreint.
- **Tests** : un fichier `x.test.ts` à côté de `x.ts` ; un bug corrigé reçoit un test
  de non-régression quand c'est faisable.
- **Commits** : en français, à l'indicatif, qui disent ce qui change et pourquoi
  (« Un bloc hub filtre sur le domaine »). Pas de mention d'outil ni de co-auteur
  automatique.
- **Décisions** : un choix d'architecture s'écrit dans `ADR/`, depuis
  `ADR/TEMPLATE.md`, avec les options écartées.
- **Dépendances** : une famille de paquets se monte ensemble (`@milkdown/*`,
  `@tauri-apps/*` et leurs crates). Voir `docs/dev/PITFALLS.md` avant une montée de
  version.
- **Dépôt public** : aucun nom de client, d'employeur ou de personne réelle, ni dans
  le code, ni dans les notes d'exemple, ni dans les messages de commit.

## Journal des versions

Toute avancée visible ajoute une entrée sous `## [Non publié]` de `CHANGELOG.md`,
écrite pour qui se sert de l'application : la fenêtre « Nouveautés » l'affiche telle
quelle.

## Publier une version

```bash
cd app
pnpm release patch   # ou minor, major, ou un numéro explicite
```

`outils/version.mjs` refuse un arbre de travail modifié, une section
`[Non publié]` vide ou une version déjà étiquetée. Il date la section, aligne le
numéro dans `app/package.json`, `tauri.conf.json` et `Cargo.toml` (un test refuse
qu'ils divergent), commite et pose l'étiquette `vX.Y.Z`. **Il ne pousse rien.**

Pousser l'étiquette publie : `git push origin main vX.Y.Z` déclenche
`.github/workflows/release.yml`, qui compile un binaire universel (Apple Silicon
et Intel), joint le `.dmg` à une version GitHub et affiche son SHA-256 dans le
journal. Reste à mettre à jour le tap Homebrew
([t2ym5u/homebrew-cairn](https://github.com/t2ym5u/homebrew-cairn)) : `version`
et `sha256` dans `Casks/cairn.rb`.

L'application n'est ni signée ni notarisée : il faudrait un compte Apple
Developer. macOS la bloque au premier lancement, et le dépôt officiel de
Homebrew refuse les applications dans ce cas, d'où un tap à part.

## Licence

MIT (`LICENSE`). Une contribution est publiée sous la même licence.
