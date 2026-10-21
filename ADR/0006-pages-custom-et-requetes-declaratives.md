# 0006. Pages custom : requêtes déclaratives, jamais de SQL exposé

- **Statut** : accepté
- **Date** : 2026-10-21
- **Portée** : personal-hub

## Contexte

L'utilisateur veut composer ses propres pages — tableaux de bord et vues sur
mesure. Deux formes sont souhaitées, héritées de l'usage d'Obsidian et de
l'essai sous Jupyter :

1. des blocs de requête déclaratifs dans les notes, à la Dataview ;
2. des cellules TypeScript qui calculent et rendent librement (ADR-0003).

La seconde pose une contrainte : la cellule Deno s'exécute **permissions
refusées par défaut**, donc sans accès au disque ni au réseau. Elle ne peut pas
interroger la base elle-même.

## Options envisagées

| Option | Pouvoir d'expression | Bac à sable | Risque |
|---|---|---|---|
| Exposer du SQL brut aux pages | maximal | rompu | écriture en base, lecture hors coffre |
| Ouvrir le réseau de la cellule vers un pont local | élevé | affaibli | surface d'attaque, port à exposer |
| Critère déclaratif, résultat injecté sur stdin | suffisant | intact | aucun |

## Décision

**`Critere` est la seule porte d'entrée aux données.** Structure déclarative et
sérialisable, jamais de SQL exposé — ni aux blocs de requête, ni aux cellules.
Elle est étendue avec l'agrégation (`grouperPar`, `agregat`, `trier`) pour que
les tableaux de bord soient exprimables sans code.

**Blocs ` ```hub ` :** le critère est écrit en YAML dans la clôture, l'application
rend le résultat. Reste du Markdown valide, donc lisible dans Obsidian.

**Cellules TypeScript :** la cellule déclare ses requêtes en en-tête. L'hôte les
exécute et **injecte les résultats en JSON sur l'entrée standard**. La cellule
calcule et rend, sans jamais toucher au disque ni au réseau.

## Conséquences

- Le bac à sable Deno reste intact : aucune permission à accorder pour qu'une
  page custom accède aux données.
- Aucune page ne peut écrire en base ni lire hors du coffre, par construction.
- Le pouvoir d'expression de `Critere` devient le plafond des tableaux de bord
  déclaratifs. Au-delà, on passe en cellule TypeScript — qui, elle, n'a pas de
  plafond sur le calcul, seulement sur l'accès.
- `Critere` devient une interface publique de fait : ses évolutions doivent
  rester rétrocompatibles, puisque les notes de l'utilisateur en dépendront.
- L'index doit porter l'agrégation en SQL, et non la déléguer à du TypeScript
  côté appelant, sous peine de charger tout le coffre en mémoire à chaque bloc.
