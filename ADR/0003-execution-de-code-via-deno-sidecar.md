# 0003. Exécution de code dans les notes via Deno en sidecar

- **Statut** : accepté
- **Date** : 2026-10-21
- **Portée** : personal-hub

## Contexte

Besoin issu d'une tentative antérieure sous Jupyter Notebook : exécuter du
TypeScript et du JavaScript depuis les notes.

Jupyter frottait parce qu'il est *code-first*, les notes y étant un sous-produit ;
le besoin ici est *notes-first*, le code étant un sous-produit. Jupyter n'a par
ailleurs aucune notion de projet, d'action ou de décision, donc aucun indicateur
possible.

## Options envisagées

| Option | TypeScript | Bac à sable | Intégration |
|---|---|---|---|
| Deno en sidecar Tauri | natif | permissions refusées par défaut | binaire embarqué |
| `rquickjs` (QuickJS) embarqué | non, à transpiler | fort | compilation Rust |
| Web Worker dans le webview | à transpiler (esbuild-wasm) | faible, même webview | aucune |
| Kernels Jupyter via ZeroMQ | oui | variable | lourde |

Deno 2.9 est déjà installé sur la machine cible.

## Décision

Deno, invoqué par `plugin-shell`. TypeScript exécuté sans étape de build,
permissions refusées par défaut.

**Binaire système plutôt que sidecar embarqué**, révisé le 21/10/2026 : embarquer
Deno ajouterait une centaine de mégaoctets au dépôt pour un outil personnel dont
la machine cible a déjà Deno installé. Le sidecar reste la voie si l'application
devait un jour être distribuée.

**Arguments verrouillés.** Le code d'une cellule est écrit dans un fichier au
chemin fixe sous le répertoire de données de l'application, ce qui permet de
figer les arguments autorisés dans les capacités Tauri :

```json
{"name": "deno", "cmd": "deno", "args": [
  "run", "--no-prompt", "--quiet",
  {"validator": "^/.+/cellules/cellule\\.ts$"}
]}
```

Le front ne peut donc pas faire exécuter autre chose que ce fichier. `--no-prompt`
fait échouer toute demande de permission au lieu de la solliciter.

**Cellules sans état en v1.** La sortie est réécrite dans le fichier Markdown
comme bloc de code, afin qu'Obsidian continue de l'afficher correctement.

## Conséquences

- Une cellule ne touche ni au réseau ni au disque sans autorisation explicite.
- Pas d'état partagé entre cellules, pas d'affichage riche, pas de sorties
  binaires en v1 : c'est précisément là que les notebooks deviennent complexes.
- `deno jupyter` reste disponible si une interopérabilité notebook réelle devient
  nécessaire plus tard.
- Le port correspondant est `RunnerPort`, donc remplaçable.
- **Deno doit être installé sur la machine.** Son absence produit un message
  explicite, pas un échec silencieux.
- Le chemin du fichier étant fixe, les exécutions sont sérialisées. Acceptable
  pour un usage mono-utilisateur ; à revoir si des cellules longues devaient
  tourner en parallèle.
- Les requêtes déclarées en tête de cellule (ADR-0006) sont injectées comme
  constante `hub` en préambule du code. Une cellule qui déclarerait sa propre
  variable `hub` entrerait en collision — limite assumée.
