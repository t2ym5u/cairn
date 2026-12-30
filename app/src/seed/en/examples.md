This note is both a demonstration and a manual: every construct is shown
**and** works. Delete it when you no longer need it — it is a note like any
other.

**The query keys stay French** — `titre`, `vue`, `types`. They are the file
format, not interface text: translating them per user would break every note
already written, and the vault would stop being portable.

## The product's bet

Obsidian is deliberately non-opinionated: it gives you files and links, and
expects you to bring the structure. The methods people stack on top collapse
because nothing enforces them.

Here, **the structure is carried by the data model**. Concretely, Cairn
refuses three things:

- opening one project beyond the limit you set yourself;
- letting a capture sleep in the inbox without the signal worsening;
- letting you forget the review, whose absence is itself an indicator.

## The entities

Six types, each a Markdown file with constrained frontmatter: `projet`,
`action`, `reunion`, `decision`, `note`, `personne`. The type decides which
fields the **Properties** panel offers, on the right in Preview mode.

Two fields are worth knowing:

- **`attendDe`** — « waiting on someone ». An action blocked on a third party
  would otherwise look exactly like one you can start, and that is how a list
  stops matching reality.
- **`recurrence`** — `hebdomadaire`, `mensuel`… A settled recurring note
  **moves on** to its next date. One note, not fifty-two.

## Query blocks

A `hub` fence is replaced by its result. It stays valid Markdown, so it
remains readable anywhere.

```hub
titre: What I can start now
vue: table
types: [action]
statuts: [a-faire, en-cours]
trier: [{champ: echeance, sens: asc}]
```

Eight views: `table`, `liste`, `compteur`, `barres`, `gantt`, `calendrier`,
`kanban`, `chronologie`. The last four work on the block's own query — so a
project's note carries the schedule of **its** subject.

```hub
titre: Where the actions stand
vue: kanban
colonnesPar: statut
types: [action]
```

```hub
titre: Breakdown by status
vue: barres
types: [action]
grouperPar: statut
```

## Code cells

A `ts run` or `js run` fence runs inside Deno, **with no network and no disk
access**. The output is written back just below, inside the note.

```js run
const days = ['Monday', 'Tuesday', 'Wednesday']
console.log(days.map((d) => d.toUpperCase()).join(' · '))
```

The `/* hub */` header declares queries; their results are injected into the
`hub` constant before execution. And `vars` carries the vault's and the note's
variables — a cell runs in a fresh process, so everything it works on has to
be handed to it up front.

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

`vars` is read **and written**: what one cell assigns to it, the later cells of
the same note find again. The process itself is gone — the value travels on
standard output, and the preview takes it back out before displaying anything.

```ts run
vars.ouvertes = hub.ouvertes.length
console.log('computed once here')
```

```ts run
console.log(`and read further down: ${vars.ouvertes} open actions`)
```

These values live as long as the note stays open and are **not** written to the
vault: a « ↻ » button forgets them. For a value meant to stay, fill the note's
**Variables** field instead.

## Callouts

A callout is a **blockquote** whose first line carries a marker — Obsidian's
convention, deliberately.

> [!note]
> Twelve types ship, in French and English alike. The settings let you add
> your own, or redefine one by reusing its name.

> [!warning]
> Recording a meeting assumes the participants agreed to it.

## Tasks

Checkboxes tick **directly**, in preview as in editing. Ticking writes into
the note.

- [x] Read this note
- [ ] Open the settings and set the project limit
- [ ] Run a first review

## Links

A `[[…]]` wikilink is clickable, and every note shows its **backlinks** in the
right-hand panel, with its outline and related notes (⌥⌘B). See [[notes/coffre-markdown]] — a note documenting a decision. A real
decision would carry `type: decision` and would enter the **Decisions** view
and the indicators. Nothing is seeded into those counters: the examples show
the types, they do not fabricate any.

## Diagrams

A `mermaid` fence is rendered in the preview.

```mermaid
flowchart LR
  A[Capture] --> B{Review}
  B -->|typed| C[Action]
  B -->|attached| D[Project note]
  C --> E[Can start now]
```

## What this note cannot show

- **The banner**, at the top of every note: it says what the note waits on and
  what it lacks — and stays silent when there is nothing to say.
- **The review**, in the sidebar: every dashboard figure becomes a question
  settled in place.
- **Export**: a note's « ⋯ » menu produces a PDF or a Word file laid out for
  paper, query blocks resolved.
- **Housekeeping**: archive what has been settled for a long time, and find
  the attachments no note refers to any more.
- **The log**, in the settings: what Cairn wrote beyond the note you were
  editing — and the button that undoes the last operation.
