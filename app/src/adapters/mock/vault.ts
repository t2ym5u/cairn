/**
 * In-memory vault, seeded with a sample set.
 *
 * Runs the whole interface without Tauri or Rust: `pnpm dev` is enough. This is
 * the immediate payoff of the port layer (ADR-0002), quite apart from any move
 * to the web.
 */
// Imported raw: Markdown fences are unmanageable inside a TS literal.
import exemples from '../../seed/examples.md?raw'
import modeleChecklist from '../../seed/template-checklist.md?raw'
import modeleReunion from '../../seed/template-meeting.md?raw'
import { toEntity } from '../../domain/frontmatter'
import type { Entity } from '../../domain/types'
import type { VaultEvent, VaultPort } from '../../ports'
import { DisplayableError } from '../../domain/errors'

const days = (n: number): string =>
  new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10)

const FILES: Record<string, string> = {
  'projects/personal-hub.md': `---
type: projet
titre: personal-hub
statut: actif
debut: ${days(14)}
echeance: ${days(-60)}
cree: ${days(14)}
modifie: ${days(0)}
tags: [outil, perso]
depot: ~/Projets/github/applications_by_claude
liens:
  Tauri v2: https://v2.tauri.app
  CodeMirror: https://codemirror.net
jalons:
  - titre: Couche de ports
    echeance: ${days(5)}
    atteint: true
  - titre: Lecture du coffre Obsidian
    echeance: ${days(-20)}
    atteint: false
  - titre: Transcription de réunion
    echeance: ${days(-45)}
    atteint: false
---
Application locale de suivi de projets, actions, réunions et notes.
Voir [[decisions/coffre-markdown]].
`,
  'projects/migration-obsidian.md': `---
type: projet
titre: Migration depuis Obsidian
statut: actif
debut: ${days(50)}
echeance: ${days(-30)}
cree: ${days(50)}
modifie: ${days(45)}
---
Rationaliser le coffre existant. Aucune activité récente : ce projet dort.
`,
  'actions/definir-modele-donnees.md': `---
type: action
titre: Définir le modèle de données
statut: fait
projet: projets/personal-hub.md
origine: manuel
cree: ${days(12)}
modifie: ${days(3)}
---
Six entités typées, portées par le frontmatter.
`,
  'actions/brancher-coffre-reel.md': `---
type: action
titre: Brancher l'adaptateur Tauri sur le vrai coffre
status: en-cours
project: projects/personal-hub.md
start: ${days(5)}
due: ${days(-7)}
origin: manuel
created: ${days(5)}
modified: ${days(1)}
---
`,
  'actions/installer-blackhole.md': `---
type: action
title: Installer BlackHole et configurer un périphérique agrégé
status: a-faire
project: projects/personal-hub.md
origin: meeting
meeting: reunions/${days(2)}-cadrage.md
created: ${days(2)}
modified: ${days(2)}
---
Sans échéance : remonte dans l'indicateur d'éparpillement.
`,
  'actions/trier-notes-vrac.md': `---
type: action
title: Trier les notes en vrac
status: a-faire
origin: manuel
due: ${days(20)}
created: ${days(40)}
modified: ${days(40)}
---
Action en retard, et rattachée à aucun project.
`,
  [`reunions/${days(2)}-cadrage.md`]: `---
type: meeting
title: Cadrage personal-hub
date: ${days(2)}
participants: [personnes/moi.md]
projects: [projects/personal-hub.md]
created: ${days(2)}
modified: ${days(2)}
---
Choix du tout-TypeScript. Voir [[decisions/aucun-rust-applicatif]].
`,
  'decisions/coffre-markdown.md': `---
type: decision
title: Le coffre Markdown est la source de vérité
date: ${days(10)}
project: projects/personal-hub.md
context: Les indicateurs exigent des données structurées, mais une base propriétaire verrouillerait les notes.
choice: Markdown + frontmatter comme vérité, SQLite en index reconstructible.
consequences: Obsidian continue d'ouvrir le coffre. Aucune migration.
cree: ${days(10)}
modifie: ${days(10)}
---
`,
  'decisions/aucun-rust-applicatif.md': `---
type: decision
titre: Aucun Rust applicatif
date: ${days(2)}
projet: projets/personal-hub.md
contexte: Tauri impose Rust comme dépendance de compilation, pas comme langage à écrire.
choix: Tout le produit en TypeScript, via les plugins officiels Tauri v2 et des sidecars.
consequences: sqlite-vec devient inaccessible, remplacé par un cosine en TS. BlackHole remplace ScreenCaptureKit.
cree: ${days(2)}
modifie: ${days(2)}
---
`,
  '_modeles/compte-rendu.md': `---
type: note
titre: Compte rendu de réunion
pourType: reunion
cree: ${days(20)}
modifie: ${days(20)}
---
${modeleReunion}`,
  '_modeles/checklist.md': `---
type: note
titre: Checklist
bloc: true
cree: ${days(20)}
modifie: ${days(20)}
---
${modeleChecklist}`,
  'personnes/moi.md': `---
type: personne
titre: Moi
cree: ${days(60)}
modifie: ${days(60)}
---
`,
  'notes/exemples-de-blocs.md': `---
type: note
titre: Exemples de blocs
projet: projets/personal-hub.md
tags: [documentation]
cree: ${days(6)}
modifie: ${days(6)}
---
${exemples}`,
  'notes/idees-en-vrac.md': `---
type: note
titre: Idées en vrac
cree: ${days(30)}
modifie: ${days(30)}
---
Note rattachée à rien et sans lien : exactement le fourre-tout à mesurer.
`,
  'notes/lecture-tauri.md': `---
type: note
titre: Lectures sur Tauri
projet: projets/personal-hub.md
cree: ${days(8)}
modifie: ${days(8)}
---
Voir [[projets/personal-hub]].
`,
}

export class MockVault implements VaultPort {
  #files = new Map(Object.entries(FILES))
  #root: string | null = '/coffre-exemple'
  #subscribers = new Set<(e: VaultEvent[]) => void>()

  async root() {
    return this.#root
  }

  async open(path?: string): Promise<string | null> {
    this.#root = path ?? this.#root
    return this.#root
  }

  async inspect(): Promise<string[]> {
    return [...this.#files.keys()]
  }

  async lister(): Promise<Entity[]> {
    const now = new Date().toISOString()
    return [...this.#files].map(([id, raw]) => toEntity(id, raw, now))
  }

  async read(id: string) {
    const raw = this.#files.get(id)
    return raw ? toEntity(id, raw, new Date().toISOString()) : null
  }

  async write(entity: Entity) {
    const { toFile } = await import('../../domain/frontmatter')
    const update = { ...entity, modified: new Date().toISOString() }
    this.#files.set(update.id, toFile(update))
    return update
  }

  async remove(id: string) {
    this.#files.delete(id)
    this.#notify([{ id, genre: 'suppression' }])
  }

  async ecrireBinaire(path: string, bytes: Uint8Array): Promise<string> {
    void bytes
    throw new DisplayableError('error.binaryWriteInFake', { path: path })
  }

  async listerFichiers(): Promise<string[]> {
    return []
  }

  async inspecterNotes(): Promise<{ id: string; content: string }[]> {
    return []
  }

  async lireBinaire(path: string): Promise<Uint8Array> {
    throw new DisplayableError('error.binaryReadInFake', { path: path })
  }

  async watch(rappel: (e: VaultEvent[]) => void) {
    this.#subscribers.add(rappel)
    return () => this.#subscribers.delete(rappel)
  }

  #notify(events: VaultEvent[] = []) {
    for (const r of this.#subscribers) r(events)
  }
}
