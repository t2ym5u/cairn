/**
 * The vault seen as the tree of folders it is on disk.
 *
 * The sidebar could already group by folder, but flat: `documentation/ors`
 * and `documentation/crm` sat side by side as two unrelated headings, and
 * `documentation` itself did not exist as anything one could fold. On a vault
 * filed by application that is a long alphabetical list, which is the same
 * heap the grouping was meant to break up.
 *
 * Nesting is what makes it navigation rather than another listing — and it is
 * worth noting that nothing here changes the format: the tree is read from
 * the identifiers, which are already the paths (ADR-0001).
 */
import type { Entity } from './types'

export interface FolderRow {
  /** Full path. `/` is the vault root, which holds the loose notes. */
  path: string
  /** Last segment, which is what is shown. */
  name: string
  /** Nesting depth, for the indent. Top-level folders are at 0. */
  depth: number
  /** Notes filed directly here, not in a subfolder. */
  entities: Entity[]
  /** Notes here and below — what the count on the heading means. */
  total: number
}

interface Node {
  name: string
  path: string
  entities: Entity[]
  children: Map<string, Node>
}

const node = (name: string, path: string): Node => ({
  name,
  path,
  entities: [],
  children: new Map(),
})

function build(entities: Entity[]): Node {
  const root = node('/', '/')
  for (const e of entities) {
    let current = root
    let path = ''
    for (const segment of e.id.split('/').slice(0, -1)) {
      path = path ? `${path}/${segment}` : segment
      let child = current.children.get(segment)
      if (!child) {
        child = node(segment, path)
        current.children.set(segment, child)
      }
      current = child
    }
    current.entities.push(e)
  }
  return root
}

const totalOf = (n: Node): number =>
  n.entities.length + [...n.children.values()].reduce((s, c) => s + totalOf(c), 0)

/**
 * The folders to draw, in order, already flattened.
 *
 * Flattened rather than handed over as a tree for the same reason
 * `visibleSections` is: a flat list renders with one `v-for` and is argued
 * about in a test, where a recursive component is neither.
 *
 * A folded folder keeps its row — one has to be able to unfold it — but
 * neither its notes nor its subfolders are walked.
 */
export function folderRows(entities: Entity[], folded: Set<string>): FolderRow[] {
  const root = build(entities)
  const rows: FolderRow[] = []

  // The loose notes come first, under `/`, and only when there are any.
  if (root.entities.length) {
    rows.push({
      path: '/',
      name: '/',
      depth: 0,
      entities: root.entities,
      total: root.entities.length,
    })
  }

  const walk = (parent: Node, depth: number) => {
    const children = [...parent.children.values()].sort((a, b) =>
      a.name.localeCompare(b.name, 'fr'),
    )
    for (const child of children) {
      rows.push({
        path: child.path,
        name: child.name,
        depth,
        entities: child.entities,
        total: totalOf(child),
      })
      if (!folded.has(child.path)) walk(child, depth + 1)
    }
  }
  walk(root, 0)
  return rows
}

/**
 * Every folder on the way to a note, outermost first.
 *
 * What revealing a note needs: unfolding its own folder is not enough when
 * the one above it is folded — the row would not be on screen to scroll to.
 */
export function ancestorsOf(id: string): string[] {
  const segments = id.split('/').slice(0, -1)
  if (!segments.length) return ['/']
  return segments.map((_, i) => segments.slice(0, i + 1).join('/'))
}
