Three constructs usable in any note.

## Query block

A `hub` fence is replaced by its result. It stays valid Markdown, so it remains
readable in Obsidian.

**The query keys stay French** — `titre`, `vue`, `types`. They are the file
format, not interface text: translating them per user would break every note
already written, and the vault would stop being portable.

```hub
titre: Actions still open
vue: table
types: [action]
statuts: [a-faire, en-cours]
trier: [{champ: echeance, sens: asc}]
```

```hub
titre: Breakdown by status
vue: barres
types: [action]
grouperPar: statut
```

## Code cell

A `ts run` or `js run` fence runs inside Deno, **with no network and no disk
access**. The output is written back just below, inside the note.

```js run
const days = ['Monday', 'Tuesday', 'Wednesday']
console.log(days.map((d) => d.toUpperCase()).join(' · '))
```

## Cell fed by the vault

The `/* hub */` header declares queries; their results are injected into the
`hub` constant before execution. The cell itself still touches nothing.

```ts run
/* hub
ouvertes: { types: [action], statuts: [a-faire, en-cours] }
projets: { types: [projet] }
*/
const noDueDate = hub.ouvertes.filter((a: any) => !a.echeance)

console.log(`${hub.projets.length} projects, ${hub.ouvertes.length} open actions`)
console.log(`of which ${noDueDate.length} with no due date:`)
for (const a of noDueDate) console.log(`  - ${a.titre}`)
```

See [[projets/personal-hub]].

## Diagram

A `mermaid` fence is rendered in the preview. Obsidian renders it too, so the
vault stays portable.

```mermaid
flowchart LR
  A[Meeting] --> B[Transcript]
  B --> C[Extraction]
  C --> D{Review}
  D -->|accepted| E[Typed actions]
  D -->|dropped| F[Nothing]
  E --> G[Dashboard]
```
