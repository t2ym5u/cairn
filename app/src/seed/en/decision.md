## Context

We had to choose where the notes live: a database of the application's own,
or ordinary Markdown files.

An internal database would have allowed richer queries and stricter
structure. It would also have locked the notes in: no longer readable
elsewhere, no longer recoverable if the application is abandoned.

## Choice

**The vault is a folder of Markdown files with YAML frontmatter**, versioned
in Git. SQLite serves only as an index, rebuildable at any moment from the
files.

## Consequences

- The notes outlive the application — that is the main reason, and it matters
  all the more now that no other reader is open on the vault.
- Git makes everything Cairn writes reversible: renames, tag merges, bulk
  creations.
- Frontmatter keys stay French and do not follow the interface language: they
  are the format, and translating them would make a vault unportable.
- A few queries stay heavier than they would be in a pure database. The price
  is accepted.
