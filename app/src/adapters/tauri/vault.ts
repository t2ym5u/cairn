import { open } from '@tauri-apps/plugin-dialog'
import {
  exists,
  mkdir,
  readDir,
  readFile,
  readTextFile,
  remove,
  watch,
  writeFile,
  writeTextFile,
} from '@tauri-apps/plugin-fs'
import { versEntite, versFichier } from '../../domain/frontmatter'
import { completer } from '../../domain/gitignore'
import type { Entity } from '../../domain/types'
import type { EvenementCoffre, VaultPort } from '../../ports'

const CLE_RACINE = 'personal-hub.racine'
const IGNORES = new Set(['.git', '.obsidian', '.trash', 'node_modules'])

/**
 * Fenêtre pendant laquelle un fichier que l'on vient d'écrire est ignoré par le
 * surveillant. Sans elle, chaque enregistrement déclencherait un rechargement
 * de ce qu'on vient tout juste d'écrire.
 */
const FENETRE_ECRITURE = 2_000

/** Coffre réel sur disque. Les chemins d'entité sont relatifs à la racine. */
export class TauriVault implements VaultPort {
  #racine: string | null = localStorage.getItem(CLE_RACINE)
  /** Écritures récentes, par chemin relatif, pour ne pas s'écouter soi-même. */
  #miennes = new Map<string, number>()

  async racine() {
    return this.#racine
  }

  /** Accès synchrone, pour les consommateurs qui ne peuvent pas attendre. */
  racineSync(): string | null {
    return this.#racine
  }

  /** Sans argument, ouvre le sélecteur de dossier natif. */
  async ouvrir(chemin?: string): Promise<string | null> {
    const choisi =
      chemin ??
      (await open({ directory: true, multiple: false, title: 'Choisir le coffre' }))
    if (typeof choisi !== 'string') return null
    if (!(await exists(choisi))) throw new Error(`Coffre introuvable : ${choisi}`)
    this.#racine = choisi
    localStorage.setItem(CLE_RACINE, choisi)
    await this.#assurerGitignore()
    return choisi
  }

  /**
   * Complète le `.gitignore` du coffre. Les enregistrements audio n'ont rien à
   * faire dans l'historique Git, et c'est irréversible une fois commité.
   */
  async #assurerGitignore() {
    const chemin = `${this.#exigerRacine()}/.gitignore`
    try {
      const actuel = (await exists(chemin)) ? await readTextFile(chemin) : ''
      const complete = completer(actuel)
      if (complete !== null) await writeTextFile(chemin, complete)
    } catch {
      // Un coffre en lecture seule ne doit pas empêcher de l'ouvrir.
    }
  }

  async lister(): Promise<Entity[]> {
    const racine = this.#exigerRacine()
    const chemins = await this.#parcourir(racine, '')
    const entites = await Promise.all(chemins.map((id) => this.lire(id)))
    return entites.filter((e): e is Entity => e !== null)
  }

  async lire(id: string) {
    const racine = this.#exigerRacine()
    const absolu = `${racine}/${id}`
    if (!(await exists(absolu))) return null
    const brut = await readTextFile(absolu)
    // Horodatage de repli : les dates réelles vivent dans le frontmatter.
    return versEntite(id, brut, new Date().toISOString())
  }

  async ecrire(entite: Entity) {
    const racine = this.#exigerRacine()
    const maj = { ...entite, modified: new Date().toISOString() }
    // Le dossier peut ne pas exister : c'est ainsi qu'on crée un dossier,
    // en y créant une note.
    const dossier = maj.id.split('/').slice(0, -1).join('/')
    if (dossier) await mkdir(`${racine}/${dossier}`, { recursive: true })
    this.#miennes.set(maj.id, Date.now())
    await writeTextFile(`${racine}/${maj.id}`, versFichier(maj))
    return maj
  }

  async supprimer(id: string) {
    this.#miennes.set(id, Date.now())
    await remove(`${this.#exigerRacine()}/${id}`)
  }

  async ecrireBinaire(chemin: string, octets: Uint8Array) {
    const racine = this.#exigerRacine()
    const dossier = chemin.split('/').slice(0, -1).join('/')
    if (dossier) await mkdir(`${racine}/${dossier}`, { recursive: true })
    await writeFile(`${racine}/${chemin}`, octets)
    return chemin
  }

  async lireBinaire(chemin: string) {
    return readFile(`${this.#exigerRacine()}/${chemin}`)
  }

  async surveiller(rappel: (evenements: EvenementCoffre[]) => void) {
    const racine = this.#exigerRacine()
    return watch(
      racine,
      (evenement) => {
        const suppression =
          typeof evenement.type === 'object' && 'remove' in evenement.type
        const evenements = evenement.paths
          .map((absolu) => this.#relatif(racine, absolu))
          .filter((id): id is string => id !== null)
          .filter((id) => !this.#estMienne(id))
          .map((id) => ({ id, genre: suppression ? 'suppression' : 'maj' }) as const)
        if (evenements.length) rappel(evenements)
      },
      { recursive: true, delayMs: 300 },
    )
  }

  /** Chemin relatif d'un `.md` du coffre, ou `null` si le fichier ne nous concerne pas. */
  #relatif(racine: string, absolu: string): string | null {
    if (!absolu.startsWith(`${racine}/`)) return null
    const id = absolu.slice(racine.length + 1)
    if (!id.toLowerCase().endsWith('.md')) return null
    const segments = id.split('/')
    if (segments.some((s) => s.startsWith('.') || IGNORES.has(s))) return null
    return id
  }

  /** Vrai si l'on vient d'écrire ce fichier soi-même. */
  #estMienne(id: string): boolean {
    const quand = this.#miennes.get(id)
    if (quand === undefined) return false
    if (Date.now() - quand > FENETRE_ECRITURE) {
      this.#miennes.delete(id)
      return false
    }
    return true
  }

  /** Parcours récursif, renvoie les chemins `.md` relatifs à la racine. */
  async #parcourir(absolu: string, prefixe: string): Promise<string[]> {
    const entrees = await readDir(absolu)
    const sorties: string[] = []
    for (const e of entrees) {
      if (e.name.startsWith('.') || IGNORES.has(e.name)) continue
      const relatif = prefixe ? `${prefixe}/${e.name}` : e.name
      if (e.isDirectory) sorties.push(...(await this.#parcourir(`${absolu}/${e.name}`, relatif)))
      else if (e.name.toLowerCase().endsWith('.md')) sorties.push(relatif)
    }
    return sorties
  }

  #exigerRacine(): string {
    if (!this.#racine) throw new Error('Aucun coffre ouvert.')
    return this.#racine
  }
}
