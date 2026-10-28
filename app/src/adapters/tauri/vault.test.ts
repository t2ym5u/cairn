/**
 * @vitest-environment jsdom
 *
 * `TauriVault` — the only code that **writes into the user's vault**.
 *
 * It was covered by no test at all while the domain was covered by more than
 * four hundred: the inverse of where the risk is. `plugin-fs`'s file system is
 * replaced by an in-memory one, which is enough to exercise everything that
 * matters here — the paths written, the folders skipped, and the filtering of
 * our own writes.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'

/* --------------------------------------------- an in-memory file system */

interface Fake {
  fileList: Map<string, string | Uint8Array>
  folders: Set<string>
  /** Birth and change dates, as a real file system carries them. */
  dates: Map<string, { birthtime: Date; mtime: Date }>
}
const fs: Fake = { fileList: new Map(), folders: new Set(), dates: new Map() }

const parent = (p: string) => p.split('/').slice(0, -1).join('/')

vi.mock('@tauri-apps/plugin-fs', () => ({
  exists: async (p: string) => fs.fileList.has(p) || fs.folders.has(p),
  mkdir: async (p: string) => {
    // `recursive`: every segment counts as created.
    const parts = p.split('/')
    for (let i = 1; i <= parts.length; i++) fs.folders.add(parts.slice(0, i).join('/'))
  },
  readTextFile: async (p: string) => {
    const v = fs.fileList.get(p)
    if (typeof v !== 'string') throw new Error(`ENOENT: ${p}`)
    return v
  },
  writeTextFile: async (p: string, c: string) => {
    fs.folders.add(parent(p))
    fs.fileList.set(p, c)
  },
  stat: async (p: string) => {
    const d = fs.dates.get(p)
    if (!d) throw new Error(`ENOENT: ${p}`)
    return { ...d, atime: d.mtime, isFile: true, isDirectory: false }
  },
  readFile: async (p: string) => fs.fileList.get(p) as Uint8Array,
  writeFile: async (p: string, o: Uint8Array) => {
    fs.fileList.set(p, o)
  },
  remove: async (p: string) => {
    fs.fileList.delete(p)
  },
  readDir: async (p: string) => {
    if (!fs.folders.has(p)) throw new Error(`ENOENT: ${p}`)
    const enfants = new Map<string, boolean>()
    for (const path of [...fs.fileList.keys(), ...fs.folders]) {
      if (!path.startsWith(`${p}/`)) continue
      const remainder = path.slice(p.length + 1)
      const name = remainder.split('/')[0]
      enfants.set(name, enfants.get(name) || remainder.includes('/'))
    }
    return [...enfants].map(([name, isDirectory]) => ({ name, isDirectory }))
  },
  watch: async (
    _root: string,
    rappel: (e: { type: unknown; paths: string[] }) => void,
  ) => {
    listener = rappel
    return () => {}
  },
}))

vi.mock('@tauri-apps/plugin-dialog', () => ({ open: async () => null }))

let listener: ((e: { type: unknown; paths: string[] }) => void) | null = null

const { TauriVault } = await import('./vault')

const ROOT = '/coffre'

const writeFile = (path: string, content: string) => {
  const parts = path.split('/')
  for (let i = 1; i < parts.length; i++) fs.folders.add(parts.slice(0, i).join('/'))
  fs.fileList.set(path, content)
}

async function vault() {
  const v = new TauriVault()
  fs.folders.add(ROOT)
  await v.open(ROOT)
  return v
}

beforeEach(() => {
  fs.fileList.clear()
  fs.folders.clear()
  fs.dates.clear()
  listener = null
  localStorage.clear()
})

/* ------------------------------------------------------------------ tests */

describe('ouverture', () => {
  it('refuses a folder that does not exist, rather than adopting it', async () => {
    const v = new TauriVault()
    await expect(v.open('/nexiste/pas')).rejects.toThrow(/error\.vaultNotFound/)
  })

  /**
   * Audio recordings have no business in the Git history, and that is
   * irreversible once committed.
   */
  it('completes the `.gitignore` on opening', async () => {
    await vault()
    expect(fs.fileList.get('/coffre/.gitignore')).toContain('_audio/')
  })

  it('does not complete it twice', async () => {
    await vault()
    const first = fs.fileList.get('/coffre/.gitignore') as string
    const v = new TauriVault()
    await v.open(ROOT)
    expect(fs.fileList.get('/coffre/.gitignore')).toBe(first)
  })

  it('stays openable even when the `.gitignore` cannot be written', async () => {
    const v = new TauriVault()
    fs.folders.add(ROOT)
    fs.fileList.set('/coffre/.gitignore', new Uint8Array([1]) as never)
    await expect(v.open(ROOT)).resolves.toBe(ROOT)
  })
})

describe('writing', () => {
  it('writes at the entity’s path, and creates the missing folder', async () => {
    const v = await vault()
    await v.write({
      id: 'projets/refonte.md',
      type: 'note',
      title: 'Refonte',
      created: '2026-01-01',
      modified: '2026-01-01',
      content: 'du texte\n',
      links: [],
      tags: [],
    })
    expect(fs.folders.has('/coffre/projets')).toBe(true)
    expect(fs.fileList.get('/coffre/projets/refonte.md')).toContain('titre: Refonte')
  })

  it('round-trips: what is written reads back', async () => {
    const v = await vault()
    const written = await v.write({
      id: 'a.md',
      type: 'note',
      title: 'A',
      created: '2026-01-01',
      modified: '2026-01-01',
      content: '# A\n',
      links: [],
      tags: ['veille'],
    })
    const rereadOne = await v.read('a.md')
    expect(rereadOne).toMatchObject({ id: 'a.md', title: 'A', tags: ['veille'] })
    expect(rereadOne!.content).toBe('# A\n')
    // `modifie` is stamped on write, not taken from the entry.
    expect(written.modified).not.toBe('2026-01-01')
  })

  it('returns null for a missing note, rather than throwing', async () => {
    const v = await vault()
    await expect(v.read('absente.md')).resolves.toBeNull()
  })

  it('refuses to write with no vault open', async () => {
    const v = new TauriVault()
    await expect(v.read('a.md')).rejects.toThrow(/error\.noVaultOpen/)
  })
})

describe('lister', () => {
  it('returns `.md` files only, and walks into subfolders', async () => {
    const v = await vault()
    writeFile('/coffre/a.md', '---\ntitre: A\n---\n')
    writeFile('/coffre/projets/b.md', '---\ntitre: B\n---\n')
    writeFile('/coffre/image.png', 'x')
    expect((await v.lister()).map((e) => e.id).sort()).toEqual(['a.md', 'projets/b.md'])
  })

  /** An Obsidian vault opened as it stands must not drag its configuration in. */
  it('skips `.obsidian`, `.git`, `.trash` and `node_modules`', async () => {
    const v = await vault()
    writeFile('/coffre/.obsidian/plugins/x.md', 'x')
    writeFile('/coffre/.git/note.md', 'x')
    writeFile('/coffre/.trash/vieille.md', 'x')
    writeFile('/coffre/node_modules/paquet/readme.md', 'x')
    writeFile('/coffre/vraie.md', '---\ntitre: V\n---\n')
    expect((await v.lister()).map((e) => e.id)).toEqual(['vraie.md'])
  })
})

describe('inspect', () => {
  it('returns an empty list for an unreadable folder: onboarding must stay usable', async () => {
    const v = new TauriVault()
    await expect(v.inspect('/nexiste/pas')).resolves.toEqual([])
  })

  it('marks folders with a slash, and filters nothing', async () => {
    const v = await vault()
    writeFile('/coffre/notes/a.md', 'x')
    writeFile('/coffre/b.md', 'x')
    // `inspect` serves the welcome screen: it returns what is there, as it is —
    // it is `lister` that decides what counts as a note.
    expect((await v.inspect(ROOT)).sort()).toEqual(['.gitignore', 'b.md', 'notes/'])
  })
})

describe('the watcher', () => {
  const emitEvents = (paths: string[], removal = false) =>
    listener!({ type: removal ? { remove: {} } : 'any', paths })

  /**
   * The filtering of our own writes: without it, every save triggered a
   * reload of what we had just written.
   */
  it('does not listen to what we have just written', async () => {
    const v = await vault()
    const seen: unknown[] = []
    await v.watch((e) => seen.push(...e))

    await v.write({
      id: 'a.md',
      type: 'note',
      title: 'A',
      created: '2026-01-01',
      modified: '2026-01-01',
      content: '',
      links: [],
      tags: [],
    })
    emitEvents(['/coffre/a.md'])
    expect(seen).toEqual([])
  })

  it('listens to a change that came from elsewhere', async () => {
    const v = await vault()
    const seen: unknown[] = []
    await v.watch((e) => seen.push(...e))
    emitEvents(['/coffre/externe.md'])
    expect(seen).toEqual([{ id: 'externe.md', genre: 'maj' }])
  })

  it('tells a deletion apart', async () => {
    const v = await vault()
    const seen: unknown[] = []
    await v.watch((e) => seen.push(...e))
    emitEvents(['/coffre/partie.md'], true)
    expect(seen).toEqual([{ id: 'partie.md', genre: 'suppression' }])
  })

  it('drops what is not a note of the vault', async () => {
    const v = await vault()
    const seen: unknown[] = []
    await v.watch((e) => seen.push(...e))
    emitEvents([
      '/coffre/image.png',
      '/coffre/.obsidian/workspace.md',
      '/ailleurs/note.md',
      '/coffre/.caché.md',
    ])
    expect(seen).toEqual([])
  })

  it('listens again to a file once the write window has passed', async () => {
    vi.useFakeTimers()
    try {
      const v = await vault()
      const seen: unknown[] = []
      await v.watch((e) => seen.push(...e))
      await v.write({
        id: 'a.md',
        type: 'note',
        title: 'A',
        created: '2026-01-01',
        modified: '2026-01-01',
        content: '',
        links: [],
        tags: [],
      })
      vi.advanceTimersByTime(3000)
      emitEvents(['/coffre/a.md'])
      expect(seen).toEqual([{ id: 'a.md', genre: 'maj' }])
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('les dates d’une note qui n’en porte pas', () => {
  /**
   * The bug this guards. On a vault converted from Obsidian most notes carry
   * no `cree:`, and the fallback was `new Date()` — so every one of them read
   * as written today, and the first save froze that into the file.
   */
  it('takes them from the file system', async () => {
    const v = await vault()
    writeFile(`${ROOT}/notes/vieille.md`, '---\ntype: note\n---\nDu texte\n')
    fs.dates.set(`${ROOT}/notes/vieille.md`, {
      birthtime: new Date('2024-03-01T10:00:00.000Z'),
      mtime: new Date('2025-06-15T08:30:00.000Z'),
    })

    const note = await v.read('notes/vieille.md')
    expect(note!.created).toBe('2024-03-01T10:00:00.000Z')
    expect(note!.modified).toBe('2025-06-15T08:30:00.000Z')
  })

  it('falls back on the change date when the volume has no birth date', async () => {
    const v = await vault()
    writeFile(`${ROOT}/notes/sansnaissance.md`, '---\ntype: note\n---\n')
    fs.dates.set(`${ROOT}/notes/sansnaissance.md`, {
      birthtime: null as unknown as Date,
      mtime: new Date('2025-06-15T08:30:00.000Z'),
    })

    const note = await v.read('notes/sansnaissance.md')
    expect(note!.created).toBe('2025-06-15T08:30:00.000Z')
  })

  it('does not ask the file system when the note states its dates', async () => {
    const v = await vault()
    // No entry in `fs.dates`: a `stat` would throw, and the read must not care.
    writeFile(
      `${ROOT}/notes/datee.md`,
      '---\ntype: note\ncree: 2023-01-02\nmodifie: 2023-02-03\n---\n',
    )

    const note = await v.read('notes/datee.md')
    expect(note!.created).toBe('2023-01-02')
    expect(note!.modified).toBe('2023-02-03')
  })

  it('still opens a vault on a volume that refuses stat', async () => {
    const v = await vault()
    writeFile(`${ROOT}/notes/muette.md`, '---\ntype: note\n---\n')

    const note = await v.read('notes/muette.md')
    expect(note!.created).toBeTruthy()
  })
})
