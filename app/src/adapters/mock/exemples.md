Trois constructions utilisables dans n'importe quelle note.

## Bloc de requête

Une clôture `hub` est remplacée par son résultat. Elle reste du Markdown valide,
donc lisible dans Obsidian.

```hub
titre: Actions encore ouvertes
vue: table
types: [action]
statuts: [a-faire, en-cours]
trier: [{champ: echeance, sens: asc}]
```

```hub
titre: Répartition par statut
vue: barres
types: [action]
grouperPar: statut
```

## Cellule de code

Une clôture `ts run` ou `js run` s'exécute dans Deno, **sans accès au réseau ni
au disque**. La sortie est réécrite juste en dessous, dans la note.

```js run
const jours = ['lundi', 'mardi', 'mercredi']
console.log(jours.map((j) => j.toUpperCase()).join(' · '))
```

## Cellule alimentée par le coffre

L'en-tête `/* hub */` déclare des requêtes ; leurs résultats sont injectés dans
la constante `hub` avant l'exécution. La cellule, elle, ne touche toujours à rien.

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

Voir [[projets/personal-hub]].

## Diagramme

Une clôture `mermaid` est rendue dans l'aperçu. Obsidian la rend aussi, donc le
coffre reste portable.

```mermaid
flowchart LR
  A[Réunion] --> B[Transcription]
  B --> C[Extraction]
  C --> D{Relecture}
  D -->|validé| E[Actions typées]
  D -->|écarté| F[Rien]
  E --> G[Tableau de bord]
```
