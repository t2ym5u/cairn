---
type: note
variables: "{ base: 40 }"
---

# Cellules

Un bloc ` ```js ` ou ` ```ts ` porte un bouton **Exécuter**, comme avec le plugin
Execute Code. Il tourne dans Deno, sans accès au disque ni au réseau, et sa sortie
est réécrite dans la note, juste en dessous.

```js
console.log("Bonjour depuis Deno")
```

Du TypeScript, typé :

```ts
const carres: number[] = [1, 2, 3].map((n) => n * n)
console.log(carres.join(", "))
```

```sortie
1, 4, 9
```

## Passer une valeur d'une cellule à l'autre

`vars` contient les variables du coffre (réglages), celles de la note (`variables:`
dans les propriétés, ici `base`), et ce que les cellules précédentes y ont posé.

```ts
vars.total = vars.base + 2
console.log(`total = ${vars.total}`)
```

```sortie
total = NaN
```

```ts
console.log(vars.total * 10)
```


## Lire le coffre

Une requête en tête de cellule arrive dans la constante `hub` :

```ts
/* hub
ouvertes:
  types: [action]
  statuts: [a-faire, en-cours, en-attente]
*/
console.log(`${hub.ouvertes.length} actions ouvertes`)
```

## Montrer du code sans bouton

Écris le nom long du langage : ` ```javascript `, ` ```typescript `.

```javascript
// Ce bloc s'affiche, il ne s'exécute pas.
```

## Ouvrir un fichier, un dossier

` ```sh run ` lance les commandes autorisées (par défaut `open`, `code`, `cursor`,
réglables), sans shell, depuis la racine du coffre. Le mot `run` reste exigé ici :
une note cite des lignes de shell bien plus souvent qu'elle ne veut les lancer.

```sh run
# Le dossier du coffre dans le Finder
open .
```

La même chose depuis la palette : « Cairn : lancer une commande ».
