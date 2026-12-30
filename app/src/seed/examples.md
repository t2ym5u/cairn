Cette note est à la fois une démonstration et un mode d'emploi : chaque
construction y est montrée **et** fonctionne. Supprime-la quand tu n'en auras
plus besoin — c'est une note comme une autre.

## Le pari du produit

Obsidian est non-opinionné : il donne des fichiers et des liens, et attend que
tu apportes la structure. Les méthodes qu'on empile par-dessus s'effondrent
parce que rien ne les fait respecter.

Ici, **la structure est portée par le modèle de données**. Concrètement, Cairn
refuse trois choses :

- ouvrir un projet de plus que la limite que tu t'es donnée ;
- laisser une capture dormir dans l'inbox sans que le signal s'aggrave ;
- te laisser oublier la revue, dont l'absence est elle-même un indicateur.

## Les entités

Six types, chacun un fichier Markdown à frontmatter contraint : `projet`,
`action`, `reunion`, `decision`, `note`, `personne`. Le type décide des champs
proposés dans le panneau **Propriétés**, à droite en mode Aperçu.

Deux champs méritent d'être connus :

- **`attendDe`** — « en attente de quelqu'un ». Une action bloquée sur un tiers
  ressemblerait sinon à une action qu'on peut démarrer, et c'est ainsi qu'une
  liste cesse de correspondre au réel.
- **`recurrence`** — `hebdomadaire`, `mensuel`… Une note récurrente réglée
  **repart** à sa date suivante. Une seule note, pas cinquante-deux.

## Les blocs de requête

Une clôture `hub` est remplacée par son résultat. Elle reste du Markdown
valide, donc lisible partout.

```hub
titre: Ce que je peux faire maintenant
vue: table
types: [action]
statuts: [a-faire, en-cours]
trier: [{champ: echeance, sens: asc}]
```

Huit vues : `table`, `liste`, `compteur`, `barres`, `gantt`, `calendrier`,
`kanban`, `chronologie`. Les quatre dernières travaillent sur la requête du
bloc — la note d'un projet porte donc le planning de **son** sujet.

```hub
titre: Où en sont les actions
vue: kanban
colonnesPar: statut
types: [action]
```

```hub
titre: Répartition par statut
vue: barres
types: [action]
grouperPar: statut
```

## Les cellules de code

Une clôture `ts run` ou `js run` s'exécute dans Deno, **sans accès au réseau ni
au disque**. La sortie est réécrite juste en dessous, dans la note.

```js run
const jours = ['lundi', 'mardi', 'mercredi']
console.log(jours.map((j) => j.toUpperCase()).join(' · '))
```

L'en-tête `/* hub */` déclare des requêtes ; leurs résultats sont injectés dans
la constante `hub` avant l'exécution. Et `vars` porte les variables du coffre
et de la note — une cellule tourne dans un processus neuf, donc tout ce sur
quoi elle travaille doit lui être remis d'avance.

```ts run
/* hub
ouvertes: { types: [action], statuts: [a-faire, en-cours] }
projets: { types: [projet] }
*/
const sansEcheance = hub.ouvertes.filter((a: any) => !a.echeance)

console.log(`${hub.projets.length} projets, ${hub.ouvertes.length} actions ouvertes`)
console.log(`dont ${sansEcheance.length} sans échéance :`)
for (const a of sansEcheance) console.log(`  - ${a.titre}`)
```

`vars` se lit, et **s'écrit** : ce qu'une cellule lui assigne, les suivantes de
la même note le retrouvent. Le processus, lui, a disparu — la valeur voyage par
la sortie standard, et l'aperçu la retire avant d'afficher.

```ts run
vars.ouvertes = hub.ouvertes.length
console.log('calculé une fois ici')
```

```ts run
console.log(`et relu plus bas : ${vars.ouvertes} actions ouvertes`)
```

Ces valeurs vivent le temps où la note reste ouverte et ne sont **pas**
enregistrées dans le coffre : un bouton « ↻ » les oublie. Pour une valeur qui
doit rester, c'est le champ **Variables** de la note qu'il faut remplir.

## Les encadrés

Un encadré est une **citation** dont la première ligne porte un marqueur —
la convention d'Obsidian, délibérément.

> [!note]
> Douze types livrés, en français comme en anglais. Les réglages permettent
> d'en ajouter, ou d'en redéfinir un en reprenant son nom.

> [!attention]
> Enregistrer une réunion suppose l'accord des participants.

## Les tâches

Les cases se cochent **directement**, en aperçu comme en édition. Cocher écrit
dans la note.

- [x] Lire cette note
- [ ] Ouvrir les réglages et régler la limite de projets
- [ ] Faire une première revue

## Les liens

Un wikilink `[[…]]` est cliquable, et chaque note affiche ses **rétroliens**
dans le panneau de droite, avec son plan et les notes proches (⌥⌘B). Voir [[notes/coffre-markdown]] — une note qui documente une décision.
Une vraie décision, elle, porterait `type: decision` et entrerait dans la vue
**Décisions** et dans les indicateurs. Rien n'est semé dans ces compteurs :
les exemples montrent les types, ils n'en fabriquent pas.

## Les diagrammes

Une clôture `mermaid` est rendue dans l'aperçu.

```mermaid
flowchart LR
  A[Capture] --> B{Revue}
  B -->|typée| C[Action]
  B -->|rattachée| D[Note de projet]
  C --> E[À faire maintenant]
```

## Ce qui ne se voit pas dans cette note

- **Le bandeau**, en tête de chaque note : il dit ce qu'elle attend et ce qui
  lui manque — et il se tait quand il n'y a rien à dire.
- **La revue**, dans le panneau latéral : chaque chiffre du tableau de bord y
  devient une question qui se règle sur place.
- **L'export** : le menu « ⋯ » d'une note sort un PDF ou un Word mis en page
  pour le papier, blocs de requête résolus.
- **L'entretien** : archiver ce qui est réglé depuis longtemps, et retrouver
  les pièces jointes que plus aucune note ne cite.
- **Le journal**, dans les réglages : ce que Cairn a écrit au-delà de la note
  que tu éditais — et le bouton qui annule la dernière opération.
