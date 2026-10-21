# 0001. Le coffre Markdown est la source de vérité, SQLite n'est qu'un index

- **Statut** : accepté
- **Date** : 2026-10-21
- **Portée** : personal-hub

## Contexte

L'outil doit produire des indicateurs (avancement, actions ouvertes, projets
dormants), ce qui exige des données structurées. La tentation est de tout mettre
dans une base applicative. Mais l'existant est un coffre Obsidian, et le risque
principal du produit est l'abandon : une base propriétaire rendrait les notes
inexploitables le jour où l'application s'arrête.

## Options envisagées

| Option | Verrouillage | Indicateurs | Migration |
|---|---|---|---|
| Base SQLite comme vérité | fort | direct | obligatoire |
| Markdown + frontmatter comme vérité, SQLite en index | aucun | via index | aucune |
| Markdown seul, sans index | aucun | impraticable | aucune |

## Décision

Les fichiers Markdown avec frontmatter YAML, versionnés en Git, sont la source de
vérité. SQLite est un index **entièrement reconstructible** à partir du coffre.

## Conséquences

- Obsidian continue d'ouvrir le coffre, aucune migration nécessaire.
- Si l'application est abandonnée, les notes survivent intactes.
- L'index peut être supprimé et reconstruit à tout moment ; aucun état critique
  n'y réside.
- En contrepartie, le modèle de données doit tenir dans du frontmatter YAML, et
  toute écriture doit passer par un écrivain unique qui garantit la cohérence
  entre fichier et index.
- Les sorties d'exécution de code sont réécrites dans le Markdown, pas stockées
  à part — voir ADR-0003.
