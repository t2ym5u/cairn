/**
 * Coffre en mémoire, amorcé avec un jeu d'exemple.
 *
 * Permet de faire tourner toute l'interface sans Tauri ni Rust : `pnpm dev`
 * suffit. C'est le gain immédiat de la couche de ports (ADR-0002), indépendant
 * de toute bascule web.
 */
// Importé en brut : les clôtures Markdown sont intenables dans un littéral TS.
import exemples from './examples.md?raw'
import modeleChecklist from './template-checklist.md?raw'
import modeleReunion from './template-meeting.md?raw'
import { versEntite } from '../../domain/frontmatter'
import type { Entity } from '../../domain/types'
import type { EvenementCoffre, VaultPort } from '../../ports'

const jours = (n: number): string =>
  new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10)

const FICHIERS: Record<string, string> = {
  'projects/personal-hub.md': `---
type: projet
titre: personal-hub
statut: actif
debut: ${jours(14)}
echeance: ${jours(-60)}
cree: ${jours(14)}
modifie: ${jours(0)}
tags: [outil, perso]
depot: ~/Projets/github/applications_by_claude
jalons:
  - titre: Couche de ports
    echeance: ${jours(5)}
    atteint: true
  - titre: Lecture du coffre Obsidian
    echeance: ${jours(-20)}
    atteint: false
  - titre: Transcription de réunion
    echeance: ${jours(-45)}
    atteint: false
---
Application locale de suivi de projets, actions, réunions et notes.
Voir [[decisions/coffre-markdown]].
`,
  'projects/migration-obsidian.md': `---
type: projet
titre: Migration depuis Obsidian
statut: actif
debut: ${jours(50)}
echeance: ${jours(-30)}
cree: ${jours(50)}
modifie: ${jours(45)}
---
Rationaliser le coffre existant. Aucune activité récente : ce projet dort.
`,
  'actions/definir-modele-donnees.md': `---
type: action
titre: Définir le modèle de données
statut: fait
projet: projets/personal-hub.md
origine: manuel
cree: ${jours(12)}
modifie: ${jours(3)}
---
Six entités typées, portées par le frontmatter.
`,
  'actions/brancher-coffre-reel.md': `---
type: action
titre: Brancher l'adaptateur Tauri sur le vrai coffre
status: en-cours
project: projects/personal-hub.md
start: ${jours(5)}
due: ${jours(-7)}
origin: manuel
created: ${jours(5)}
modified: ${jours(1)}
---
`,
  'actions/installer-blackhole.md': `---
type: action
title: Installer BlackHole et configurer un périphérique agrégé
status: a-faire
project: projects/personal-hub.md
origin: meeting
meeting: reunions/${jours(2)}-cadrage.md
created: ${jours(2)}
modified: ${jours(2)}
---
Sans échéance : remonte dans l'indicateur d'éparpillement.
`,
  'actions/trier-notes-vrac.md': `---
type: action
title: Trier les notes en vrac
status: a-faire
origin: manuel
due: ${jours(20)}
created: ${jours(40)}
modified: ${jours(40)}
---
Action en retard, et rattachée à aucun project.
`,
  [`reunions/${jours(2)}-cadrage.md`]: `---
type: meeting
title: Cadrage personal-hub
date: ${jours(2)}
participants: [personnes/moi.md]
projects: [projects/personal-hub.md]
created: ${jours(2)}
modified: ${jours(2)}
---
Choix du tout-TypeScript. Voir [[decisions/aucun-rust-applicatif]].
`,
  'decisions/coffre-markdown.md': `---
type: decision
title: Le coffre Markdown est la source de vérité
date: ${jours(10)}
project: projects/personal-hub.md
context: Les indicateurs exigent des données structurées, mais une base propriétaire verrouillerait les notes.
choice: Markdown + frontmatter comme vérité, SQLite en index reconstructible.
consequences: Obsidian continue d'ouvrir le coffre. Aucune migration.
cree: ${jours(10)}
modifie: ${jours(10)}
---
`,
  'decisions/aucun-rust-applicatif.md': `---
type: decision
titre: Aucun Rust applicatif
date: ${jours(2)}
projet: projets/personal-hub.md
contexte: Tauri impose Rust comme dépendance de compilation, pas comme langage à écrire.
choix: Tout le produit en TypeScript, via les plugins officiels Tauri v2 et des sidecars.
consequences: sqlite-vec devient inaccessible, remplacé par un cosinus en TS. BlackHole remplace ScreenCaptureKit.
cree: ${jours(2)}
modifie: ${jours(2)}
---
`,
  '_modeles/compte-rendu.md': `---
type: note
titre: Compte rendu de réunion
pourType: reunion
cree: ${jours(20)}
modifie: ${jours(20)}
---
${modeleReunion}`,
  '_modeles/checklist.md': `---
type: note
titre: Checklist
bloc: true
cree: ${jours(20)}
modifie: ${jours(20)}
---
${modeleChecklist}`,
  'personnes/moi.md': `---
type: personne
titre: Moi
cree: ${jours(60)}
modifie: ${jours(60)}
---
`,
  'notes/exemples-de-blocs.md': `---
type: note
titre: Exemples de blocs
projet: projets/personal-hub.md
tags: [documentation]
cree: ${jours(6)}
modifie: ${jours(6)}
---
${exemples}`,
  'notes/idees-en-vrac.md': `---
type: note
titre: Idées en vrac
cree: ${jours(30)}
modifie: ${jours(30)}
---
Note rattachée à rien et sans lien : exactement le fourre-tout à mesurer.
`,
  'notes/lecture-tauri.md': `---
type: note
titre: Lectures sur Tauri
projet: projets/personal-hub.md
cree: ${jours(8)}
modifie: ${jours(8)}
---
Voir [[projets/personal-hub]].
`,
}

export class MockVault implements VaultPort {
  #fichiers = new Map(Object.entries(FICHIERS))
  #racine: string | null = '/coffre-exemple'
  #abonnes = new Set<(e: EvenementCoffre[]) => void>()

  async racine() {
    return this.#racine
  }

  async ouvrir(chemin?: string): Promise<string | null> {
    this.#racine = chemin ?? this.#racine
    return this.#racine
  }

  async lister(): Promise<Entity[]> {
    const maintenant = new Date().toISOString()
    return [...this.#fichiers].map(([id, brut]) => versEntite(id, brut, maintenant))
  }

  async lire(id: string) {
    const brut = this.#fichiers.get(id)
    return brut ? versEntite(id, brut, new Date().toISOString()) : null
  }

  async ecrire(entite: Entity) {
    const { versFichier } = await import('../../domain/frontmatter')
    const maj = { ...entite, modified: new Date().toISOString() }
    this.#fichiers.set(maj.id, versFichier(maj))
    return maj
  }

  async supprimer(id: string) {
    this.#fichiers.delete(id)
    this.#notifier([{ id, genre: 'suppression' }])
  }

  async ecrireBinaire(chemin: string, octets: Uint8Array): Promise<string> {
    void octets
    throw new Error(
      `Écriture binaire (${chemin}) : indisponible dans l'adaptateur factice. ` +
        "Lancer l'application Tauri.",
    )
  }

  async lireBinaire(chemin: string): Promise<Uint8Array> {
    throw new Error(`Lecture binaire (${chemin}) : indisponible dans l'adaptateur factice.`)
  }

  async surveiller(rappel: (e: EvenementCoffre[]) => void) {
    this.#abonnes.add(rappel)
    return () => this.#abonnes.delete(rappel)
  }

  #notifier(evenements: EvenementCoffre[] = []) {
    for (const r of this.#abonnes) r(evenements)
  }
}
