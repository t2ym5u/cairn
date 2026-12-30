# 0005. Aucun Rust applicatif : tout le code du produit est en TypeScript

- **Statut** : remplacé par ADR-0018
- **Date** : 2026-10-21
- **Portée** : personal-hub

## Contexte

Choix explicite de l'utilisateur : écrire le produit en TypeScript, pas en Rust.

Un binaire Tauri *est* un binaire Rust — `src-tauri/` est un crate, et cela ne se
contourne pas. La question est donc de savoir si l'on peut couvrir tout le
périmètre sans écrire de Rust applicatif.

## Décision

Oui. Le `src-tauri/main.rs` reste le fichier généré, d'une vingtaine de lignes,
auquel on ne retouche pas. Tout le reste est en TypeScript, via les plugins
officiels de Tauri v2.

| Besoin | Moyen | Rust à écrire |
|---|---|---|
| Lire/écrire le coffre | `plugin-fs` | aucun |
| Ouvrir un document en natif | `plugin-opener` | aucun |
| Index SQLite | `plugin-sql` | aucun |
| Lancer Deno et whisper.cpp | `plugin-shell`, sidecars | aucun |
| Appeler Ollama et l'API Claude | `plugin-http` | aucun |
| Enregistrer le micro | `getUserMedia` + `MediaRecorder` | aucun |
| Lire le Trousseau macOS | `security` via `plugin-shell` | aucun |

## Conséquences

- **`rustup` reste nécessaire pour compiler.** C'est une dépendance de build, pas
  un langage à apprendre. Si cette installation était refusée, Tauri deviendrait
  inviable et l'alternative serait Electron — backend Node, zéro Rust, au prix
  d'un binaire bien plus lourd et d'une empreinte mémoire supérieure.
- **ADR-0004 est révisée** : le port d'extraction passe côté TypeScript, avec des
  mesures de protection de la clé d'API qui ne reposent plus sur l'isolation du
  webview.
- **La capture du son système bascule de ScreenCaptureKit vers BlackHole.**
  ScreenCaptureKit exigerait du natif. BlackHole expose le son système comme un
  périphérique d'entrée ordinaire, donc `getUserMedia` le capte avec l'API web
  standard. Le chemin sans Rust se trouve être aussi le plus simple. Coût : un
  pilote à installer, et un périphérique agrégé à configurer sur la machine.
- Les traitements lourds restent hors du webview, dans des **sidecars** (Deno,
  whisper.cpp), donc les performances ne sont pas sacrifiées au confort du
  TypeScript.
- **`sqlite-vec` devient inaccessible** : `plugin-sql` n'expose pas le chargement
  d'extensions SQLite. Remplacé par des embeddings Ollama stockés en BLOB et une
  similarité cosinus calculée en TypeScript — suffisant à l'échelle d'un coffre
  personnel, où quelques milliers de notes se comparent en millisecondes. FTS5,
  compilé par défaut dans SQLite, reste disponible pour le plein texte.
- **whisper.cpp passe par un sidecar**, et non par les bindings `whisper-rs`.
- Limite à surveiller : si un besoin futur n'a ni plugin officiel ni équivalent
  en sidecar, il faudra soit écrire un plugin Rust, soit renoncer. Aucun besoin
  identifié aujourd'hui n'entre dans ce cas.
