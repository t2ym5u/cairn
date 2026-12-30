---
type: note
---
```js
console.log("Here");
```

```sortie
Here
```

# Requêtes dans une note

Un bloc ` ```hub ` interroge le coffre et dessine la réponse sur place.
Même format que l'application Cairn.

Actions ouvertes, en tableau :

```hub
titre: Actions ouvertes
types: [action]
statuts: [a-faire, en-cours, en-attente]
colonnes: [titre, statut, echeance]
```

Combien d'actions attendent une date :

```hub
vue: compteur
types: [action]
sans: [echeance]
```

Les actions, par statut :

```hub
vue: kanban
types: [action]
```

Ce qui se passe ce mois-ci :

```hub
vue: calendrier
types: [action, reunion, decision]
```

Le planning des sujets :

```hub
vue: gantt
types: [projet, action]
```

Une cellule peut aussi lire le coffre, par une requête en tête :

```ts run
/* hub
ouvertes:
  types: [action]
  statuts: [a-faire, en-cours]
*/
console.log(`${hub.ouvertes.length} actions ouvertes`)
```

```sortie
0 actions ouvertes
```

