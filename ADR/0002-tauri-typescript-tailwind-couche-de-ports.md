# 0002. Tauri + Vue 3 + TypeScript + Tailwind, avec une couche de ports

- **Statut** : accepté — en partie remplacé par ADR-0018
- **Date** : 2026-10-21
- **Portée** : personal-hub

## Contexte

Application de bureau locale demandée explicitement en Tauri, en TypeScript et
Tailwind, avec Vue 3 comme framework front. Une bascule vers un mode web est
évoquée comme éventualité lointaine, non planifiée.

Note : `context.md` conclut à la JVM et déconseille Rust. Cette conclusion portait
sur les plateformes d'entreprise et leurs plugins, pas sur une application de
bureau — elle ne s'applique pas ici.

## Décision

Tauri v2, front Vue 3 + TypeScript + Tailwind, bundler Vite. CodeMirror 6 étant
agnostique du framework, il s'intègre dans Vue sans adaptateur dédié.

Voir ADR-0005 : aucun Rust applicatif n'est écrit. Le front ne consomme **jamais** les API
Tauri directement : il parle à des interfaces TypeScript (`VaultPort`,
`IndexPort`, `AudioPort`, `TranscriberPort`, `ExtractorPort`, `ShellPort`,
`RunnerPort`) dont l'adaptateur Tauri est une implémentation parmi d'autres.

Règle d'hygiène : aucun `import` de `@tauri-apps/*` en dehors du répertoire des
adaptateurs.

## Conséquences

**Gains immédiats, indépendants de toute bascule web** : l'interface est testable
sur un adaptateur factice, sans Rust ni webview.

**Ce qu'un mode web ne pourra jamais faire**, et qu'il faut acter maintenant :

- ouvrir un document dans son application native — un navigateur ne lance pas
  Preview ni Excel ;
- capturer le son système ;
- accéder directement au coffre (File System Access API : Chromium seulement,
  sous autorisation explicite).

Un mode web supposerait donc un serveur hébergeant le coffre, ce qui contredit la
contrainte « 100 % local » et dégrade le produit. **On garde la couture, on ne
tord pas la conception pour ce mode.**
