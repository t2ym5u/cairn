/**
 * @vitest-environment jsdom
 *
 * `TauriVault` — le seul code qui **écrit dans le coffre de l'utilisateur**.
 *
 * Il n'était couvert par aucun test quand le domaine l'était par plus de
 * quatre cents : l'inverse du risque réel. Le système de fichiers de
 * `plugin-fs` est remplacé par une implémentation en mémoire, ce qui suffit à
 * exercer tout ce qui compte ici — les chemins écrits, les dossiers ignorés,
 * et le filtrage de nos propres écritures.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'

/* ------------------------------------- un système de fichiers en mémoire */

interface Faux {
  fichiers: Map<string, string | Uint8Array>
  dossiers: Set<string>
}
const fs: Faux = { fichiers: new Map(), dossiers: new Set() }

const parent = (p: string) => p.split('/').slice(0, -1).join('/')

vi.mock('@tauri-apps/plugin-fs', () => ({
  exists: async (p: string) => fs.fichiers.has(p) || fs.dossiers.has(p),
  mkdir: async (p: string) => {
    // `recursive`: chaque segment compte comme créé.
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

const RACINE = '/coffre'

const ecrireFichier = (chemin: string, contenu: string) => {
  const parts = chemin.split('/')
  for (let i = 1; i < parts.length; i++) fs.dossiers.add(parts.slice(0, i).join('/'))
  fs.fichiers.set(chemin, contenu)
}

async function coffre() {
  const v = new TauriVault()
  fs.dossiers.add(RACINE)
  await v.open(RACINE)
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
  it('refuse un dossier qui n’existe pas, plutôt que de l’adopter', async () => {
    const v = new TauriVault()
    await expect(v.open('/nexiste/pas')).rejects.toThrow(/coffreIntrouvable/)
  })

  /**
   * Les enregistrements audio n'ont rien à faire dans l'historique Git, et
   * c'est irréversible une fois commité.
   */
  it('complète le `.gitignore` à l’ouverture', async () => {
    await coffre()
    expect(fs.fichiers.get('/coffre/.gitignore')).toContain('_audio/')
  })

  it('ne le complète pas deux fois', async () => {
    await coffre()
    const premier = fs.fichiers.get('/coffre/.gitignore') as string
    const v = new TauriVault()
    await v.open(RACINE)
    expect(fs.fichiers.get('/coffre/.gitignore')).toBe(premier)
  })

  it('reste ouvrable même si le `.gitignore` ne peut pas être écrit', async () => {
    const v = new TauriVault()
    fs.dossiers.add(RACINE)
    fs.fichiers.set('/coffre/.gitignore', new Uint8Array([1]) as never)
    await expect(v.open(RACINE)).resolves.toBe(RACINE)
  })
})

describe('écriture', () => {
  it('écrit au chemin de l’entité, et crée le dossier manquant', async () => {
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

  it('fait un aller-retour : ce qui est écrit se relit', async () => {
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
    // `modifie` est posé à l'écriture, pas repris de l'entrée.
    expect(ecrite.modified).not.toBe('2026-01-01')
  })

  it('rend null pour une note absente, plutôt que de lever', async () => {
    const v = await coffre()
    await expect(v.read('absente.md')).resolves.toBeNull()
  })

  it('refuse d’écrire sans coffre ouvert', async () => {
    const v = new TauriVault()
    await expect(v.read('a.md')).rejects.toThrow(/aucunCoffreOuvert/)
  })
})

describe('lister', () => {
  it('ne rend que des `.md`, et descend dans les sous-dossiers', async () => {
    const v = await coffre()
    ecrireFichier('/coffre/a.md', '---\ntitre: A\n---\n')
    ecrireFichier('/coffre/projets/b.md', '---\ntitre: B\n---\n')
    ecrireFichier('/coffre/image.png', 'x')
    expect((await v.lister()).map((e) => e.id).sort()).toEqual(['a.md', 'projets/b.md'])
  })

  /** Un coffre Obsidian ouvert tel quel ne doit pas ramener sa configuration. */
  it('ignore `.obsidian`, `.git`, `.trash` et `node_modules`', async () => {
    const v = await coffre()
    ecrireFichier('/coffre/.obsidian/plugins/x.md', 'x')
    ecrireFichier('/coffre/.git/note.md', 'x')
    ecrireFichier('/coffre/.trash/vieille.md', 'x')
    ecrireFichier('/coffre/node_modules/paquet/readme.md', 'x')
    ecrireFichier('/coffre/vraie.md', '---\ntitre: V\n---\n')
    expect((await v.lister()).map((e) => e.id)).toEqual(['vraie.md'])
  })
})

describe('inspect', () => {
  it('rend une liste vide sur un dossier illisible : l’accueil doit rester utilisable', async () => {
    const v = new TauriVault()
    await expect(v.inspect('/nexiste/pas')).resolves.toEqual([])
  })

  it('marque les dossiers d’une barre oblique, et ne filtre rien', async () => {
    const v = await coffre()
    ecrireFichier('/coffre/notes/a.md', 'x')
    ecrireFichier('/coffre/b.md', 'x')
    // `inspect` sert l'écran d'accueil : il rend ce qui est là, tel quel —
    // c'est `lister` qui décide ce qui est une note.
    expect((await v.inspect(RACINE)).sort()).toEqual(['.gitignore', 'b.md', 'notes/'])
  })
})

describe('le surveillant', () => {
  const emettre = (paths: string[], suppression = false) =>
    ecouteur!({ type: suppression ? { remove: {} } : 'any', paths })

  /**
   * Le filtrage de nos propres écritures : sans lui, chaque enregistrement
   * déclenchait un rechargement de ce qu'on venait d'écrire.
   */
  it('n’écoute pas ce que nous venons d’écrire', async () => {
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
    emettre(['/coffre/a.md'])
    expect(vus).toEqual([])
  })

  it('écoute une modification venue d’ailleurs', async () => {
    const v = await coffre()
    const vus: unknown[] = []
    await v.watch((e) => vus.push(...e))
    emettre(['/coffre/externe.md'])
    expect(vus).toEqual([{ id: 'externe.md', genre: 'maj' }])
  })

  it('distingue une suppression', async () => {
    const v = await coffre()
    const vus: unknown[] = []
    await v.watch((e) => vus.push(...e))
    emettre(['/coffre/partie.md'], true)
    expect(vus).toEqual([{ id: 'partie.md', genre: 'suppression' }])
  })

  it('écarte ce qui n’est pas une note du coffre', async () => {
    const v = await coffre()
    const vus: unknown[] = []
    await v.watch((e) => vus.push(...e))
    emettre([
      '/coffre/image.png',
      '/coffre/.obsidian/workspace.md',
      '/ailleurs/note.md',
      '/coffre/.caché.md',
    ])
    expect(vus).toEqual([])
  })

  it('rouvre l’écoute d’un fichier passé la fenêtre d’écriture', async () => {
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
      emettre(['/coffre/a.md'])
      expect(vus).toEqual([{ id: 'a.md', genre: 'maj' }])
    } finally {
      vi.useRealTimers()
    }
  })
})
