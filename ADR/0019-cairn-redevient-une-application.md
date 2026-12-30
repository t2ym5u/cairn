# 0019. Cairn redevient une application, le plugin Obsidian suit

- **Statut** : accepté
- **Date** : 2026-12-30
- **Portée** : cairn
- **Remplace** : [ADR-0018](0018-cairn-devient-un-plugin-obsidian.md)

## Contexte

ADR-0018 (2026-11-02) a fait de Cairn un plugin Obsidian, pour une raison
assumée : l'utilisateur refusait de porter la charge d'un éditeur maison. Le
plugin a été écrit (`obsidian/`), et l'application Tauri (`app/`) déclarée en
fin de vie.

Le 2026-12-30, la question est revenue par un autre chemin : l'utilisateur
cherche un outil d'écriture Markdown à son identité, entre Obsidian et VS Code,
qui serve de base à ses prochains outils. L'application Cairn est déjà cette
coquille — Tauri, CodeMirror, Milkdown, onglets, palette, et le contrat des
fonctionnalités d'ADR-0017. Un plugin, par construction, ne peut pas l'être :
l'identité, l'éditeur et l'API appartiennent à Obsidian.

L'utilisateur a tranché le même jour : **on reprend Cairn comme application, et
on essaie de garder le plugin Obsidian à jour.**

## Options envisagées

| Option | Identité propre | Charge de l'éditeur | Refus | Plugin |
|---|---|---|---|---|
| A. Rester sur ADR-0018 | non — celle d'Obsidian | aucune | signal | seule forme |
| **B. L'application d'abord, le plugin suit** | **oui** | **à nous** | **ferme dans l'application** | **maintenu sur le domaine partagé** |
| C. L'application seule, plugin retiré | oui | à nous | ferme | abandonné |

## Décision

**Option B.** L'application est la forme principale de Cairn ; le plugin
Obsidian est une seconde porte sur le même coffre, maintenue au mieux.

- **L'application reçoit les évolutions.** La ROADMAP la décrit d'abord.
- **Le plugin suit par le domaine partagé.** Il ne reprend que des modules purs
  (`obsidian/src/core.ts` est sa seule porte vers `app/src`), donc une règle
  corrigée dans le domaine l'est pour les deux. Ce qui ne vit que dans
  l'interface de l'application n'a pas à être porté.
- **Le coffre reste un seul format.** Un même coffre doit pouvoir être ouvert
  par les deux sans diverger : ce que l'un écrit, l'autre le lit.
- **« Au mieux » a une limite.** Si tenir le plugin à jour coûte plus qu'il ne
  rapporte, il est gelé à sa dernière version, et cela se dit dans son README
  plutôt que de pourrir en silence.

Ce que cette décision ne tranche pas : faire de l'application une base
générique dont Cairn, Gantt Live et Architexte seraient des modules. C'est une
question distincte (`docs/TO_DECIDE.md`).

## Conséquences

### Ce qui retrouve son effet

- **ADR-0014, points 1 et 2** : Cairn est le point d'entrée, et ses refus sont
  fermes dans l'application. Dans le plugin, ils restent des signaux.
- **ADR-0009** (éditeur par blocs Milkdown), **ADR-0010** (jetons et thème),
  **ADR-0011** (vues temporelles et capture rapide) : de nouveau en vigueur.
- **ADR-0002** et **ADR-0005** : Tauri, Tailwind, la couche de ports et
  l'absence de Rust applicatif.
- La conclusion d'ADR-0016 — ne pas faire de Cairn un plugin — redevient la
  ligne, à ceci près que le plugin existe et qu'on le garde.

### Ce qui reste d'ADR-0018

- Le plugin, son coffre de démarrage et TaskNotes comme gestionnaire d'actions
  côté Obsidian.
- Les refus devenus signaux, dans le plugin seulement.
- Les points à revérifier (crochet avant écriture, licence d'Obsidian, santé
  de TaskNotes, plugins de réunion), qui ne concernent plus que le plugin.

### Coûts assumés

- **La charge de l'éditeur revient.** C'est le coût qu'ADR-0018 avait refusé ;
  il est ici accepté en échange de l'identité propre. Le critère de la ROADMAP
  — une évolution répond à une question qu'on se pose devant ses notes — reste
  le garde-fou contre la dérive « devenir un meilleur Obsidian ».
- **Deux formes à tenir cohérentes.** Chaque changement de format du coffre
  doit être lu par les deux. Le premier écart était déjà là : l'application lisait
  `projet` comme un chemin, le plugin et TaskNotes l'écrivent comme un lien
  (`projet: ["[[refonte]]"]`). Corrigé le 2026-12-30 (`domain/references.ts`).
- **Le plugin dépend de l'arbre de l'application** (`../app/src`,
  `../app/node_modules`). Tant que c'est le cas, une refonte de l'application
  peut casser le plugin sans qu'on le voie : ses tests doivent tourner à chaque
  changement du domaine. Sortir le domaine dans un paquet partagé reste la
  forme propre, à faire quand le coût s'en fera sentir.
- **La page publique et les README** présentaient le plugin comme la voie
  principale ; ils sont réécrits avec cette décision.
