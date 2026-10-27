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
  fichiers: Map<string, string | Uint8Array>
  dossiers: Set<string>
}
const fs: Fake = { fichiers: new Map(), dossiers: new Set() }

const parent = (p: string) => p.split('/').slice(0, -1).join('/')

vi.mock('@tauri-apps/plugin-fs', () => ({
  exists: async (p: string) => fs.fichiers.has(p) || fs.dossiers.has(p),
  mkdir: async (p: string) => {
    // `recursive`: every segment counts as created.
    const parts = p.split('/')
    for (let i = 1; i <= parts.length; i++) fs.dossiers.add(parts.slice(0, i).join('/'))
  },
  readTextFile: async (p: string) => {
    const v = fs.fichiers.get(p)
    if (typeof v !== 'string') throw new Error(`ENOENT: ${p}`)
    return v
  },
  writeTextFile: async (p: string, c: string) => {
    fs.dossiers.add(parent(p))
    fs.fichiers.set(p, c)
  },
  readFile: async (p: string) => fs.fichiers.get(p) as Uint8Array,
  writeFile: async (p: string, o: Uint8Array) => {
    fs.fichiers.set(p, o)
  },
  remove: async (p: string) => {
    fs.fichiers.delete(p)
  },
  readDir: async (p: string) => {
    if (!fs.dossiers.has(p)) throw new Error(`ENOENT: ${p}`)
    const enfants = new Map<string, boolean>()
    for (const chemin of [...fs.fichiers.keys(), ...fs.dossiers]) {
      if (!chemin.startsWith(`${p}/`)) continue
      const reste = chemin.slice(p.length + 1)
      const nom = reste.split('/')[0]
      enfants.set(nom, enfants.get(nom) || reste.includes('/'))
    }
    return [...enfants].map(([name, isDirectory]) => ({ name, isDirectory }))
  },
  watch: async (
    _root: string,
    rappel: (e: { type: unknown; paths: string[] }) => void,
  ) => {
    ecouteur = rappel
    return () => {}
  },
}))

vi.mock('@tauri-apps/plugin-dialog', () => ({ open: async () => null }))

let ecouteur: ((e: { type: unknown; paths: string[] }) => void) | null = null

const { TauriVault } = await import('./vault')

const ROOT = '/coffre'

const writeFile = (chemin: string, contenu: string) => {
  const parts = chemin.split('/')
  for (let i = 1; i < parts.length; i++) fs.dossiers.add(parts.slice(0, i).join('/'))
  fs.fichiers.set(chemin, contenu)
}

async function coffre() {
  const v = new TauriVault()
  fs.dossiers.add(ROOT)
  await v.open(ROOT)
  return v
}

beforeEach(() => {
  fs.fichiers.clear()
  fs.dossiers.clear()
  ecouteur = null
  localStorage.clear()
})

/* ------------------------------------------------------------------ tests */

describe('ouverture', () => {
  it('refuses a folder that does not exist, rather than adopting it', async () => {
    const v = new TauriVault()
    await expect(v.open('/nexiste/pas')).rejects.toThrow(/coffreIntrouvable/)
  })

  /**
   * Audio recordings have no business in the Git history, and that is
   * irreversible once committed.
   */
  it('completes the `.gitignore` on opening', async () => {
    await coffre()
    expect(fs.fichiers.get('/coffre/.gitignore')).toContain('_audio/')
  })

  it('does not complete it twice', async () => {
    await coffre()
    const premier = fs.fichiers.get('/coffre/.gitignore') as string
    const v = new TauriVault()
    await v.open(ROOT)
    expect(fs.fichiers.get('/coffre/.gitignore')).toBe(premier)
  })

  it('stays openable even when the `.gitignore` cannot be written', async () => {
    const v = new TauriVault()
    fs.dossiers.add(ROOT)
    fs.fichiers.set('/coffre/.gitignore', new Uint8Array([1]) as never)
    await expect(v.open(ROOT)).resolves.toBe(ROOT)
  })
})

describe('writing', () => {
  it('writes at the entity’s path, and creates the missing folder', async () => {
    const v = await coffre()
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
    expect(fs.dossiers.has('/coffre/projets')).toBe(true)
    expect(fs.fichiers.get('/coffre/projets/refonte.md')).toContain('titre: Refonte')
  })

  it('round-trips: what is written reads back', async () => {
    const v = await coffre()
    const ecrite = await v.write({
      id: 'a.md',
      type: 'note',
      title: 'A',
      created: '2026-01-01',
      modified: '2026-01-01',
      content: '# A\n',
      links: [],
      tags: ['veille'],
    })
    const relue = await v.read('a.md')
    expect(relue).toMatchObject({ id: 'a.md', title: 'A', tags: ['veille'] })
    expect(relue!.content).toBe('# A\n')
    // `modifie` is stamped on write, not taken from the entry.
    expect(ecrite.modified).not.toBe('2026-01-01')
  })

  it('returns null for a missing note, rather than throwing', async () => {
    const v = await coffre()
    await expect(v.read('absente.md')).resolves.toBeNull()
  })

  it('refuses to write with no vault open', async () => {
    const v = new TauriVault()
    await expect(v.read('a.md')).rejects.toThrow(/aucunCoffreOuvert/)
  })
})

describe('lister', () => {
  it('returns `.md` files only, and walks into subfolders', async () => {
    const v = await coffre()
    writeFile('/coffre/a.md', '---\ntitre: A\n---\n')
    writeFile('/coffre/projets/b.md', '---\ntitre: B\n---\n')
    writeFile('/coffre/image.png', 'x')
    expect((await v.lister()).map((e) => e.id).sort()).toEqual(['a.md', 'projets/b.md'])
  })

  /** An Obsidian vault opened as it stands must not drag its configuration in. */
  it('ignore `.obsidian`, `.git`, `.trash` et `node_modules`', async () => {
    const v = await coffre()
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
    const v = await coffre()
    writeFile('/coffre/notes/a.md', 'x')
    writeFile('/coffre/b.md', 'x')
    // `inspect` serves the welcome screen: it returns what is there, as it is —
    // it is `lister` that decides what counts as a note.
    expect((await v.inspect(ROOT)).sort()).toEqual(['.gitignore', 'b.md', 'notes/'])
  })
})

describe('le surveillant', () => {
  const emitEvents = (paths: string[], suppression = false) =>
    ecouteur!({ type: suppression ? { remove: {} } : 'any', paths })

  /**
   * The filtering of our own writes: without it, every save triggered a
   * reload of what we had just written.
   */
  it('does not listen to what we have just written', async () => {
    const v = await coffre()
    const vus: unknown[] = []
    await v.watch((e) => vus.push(...e))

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
    expect(vus).toEqual([])
  })

  it('listens to a change that came from elsewhere', async () => {
    const v = await coffre()
    const vus: unknown[] = []
    await v.watch((e) => vus.push(...e))
    emitEvents(['/coffre/externe.md'])
    expect(vus).toEqual([{ id: 'externe.md', genre: 'maj' }])
  })

  it('distingue une suppression', async () => {
    const v = await coffre()
    const vus: unknown[] = []
    await v.watch((e) => vus.push(...e))
    emitEvents(['/coffre/partie.md'], true)
    expect(vus).toEqual([{ id: 'partie.md', genre: 'suppression' }])
  })

  it('drops what is not a note of the vault', async () => {
    const v = await coffre()
    const vus: unknown[] = []
    await v.watch((e) => vus.push(...e))
    emitEvents([
      '/coffre/image.png',
      '/coffre/.obsidian/workspace.md',
      '/ailleurs/note.md',
      '/coffre/.caché.md',
    ])
    expect(vus).toEqual([])
  })

  it('listens again to a file once the write window has passed', async () => {
    vi.useFakeTimers()
    try {
      const v = await coffre()
      const vus: unknown[] = []
      await v.watch((e) => vus.push(...e))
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
      expect(vus).toEqual([{ id: 'a.md', genre: 'maj' }])
    } finally {
      vi.useRealTimers()
    }
  })
})
