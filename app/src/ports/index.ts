/**
 * Couche de ports (ADR-0002).
 *
 * Le front ne consomme jamais les API Tauri directement : il parle à ces
 * interfaces. L'adaptateur Tauri en est une implémentation, l'adaptateur
 * factice une autre.
 *
 * Règle d'hygiène : aucun `import` de `@tauri-apps/*` hors de `src/adapters/tauri/`.
 */
import type { EditeurCode } from '../domain/editeur-externe'
import type { Entity, EntityType } from '../domain/types'

export interface EvenementCoffre {
  /** Chemin relatif de l'entité touchée. */
  id: string
  genre: 'maj' | 'suppression'
}

/** Lecture et écriture du coffre Markdown. Seule source de vérité (ADR-0001). */
export interface VaultPort {
  /** Chemin absolu du coffre, ou `null` si aucun n'est encore ouvert. */
  racine(): Promise<string | null>
  /**
   * Ouvre un coffre. Sans argument, propose un sélecteur de dossier.
   * Rend le chemin retenu, ou `null` si le choix a été abandonné.
   */
  ouvrir(chemin?: string): Promise<string | null>
  /** Toutes les entités du coffre. Les fichiers sans frontmatter deviennent des notes. */
  lister(): Promise<Entity[]>
  lire(id: string): Promise<Entity | null>
  /** Écrit l'entité et renvoie sa version relue, horodatage à jour. */
  ecrire(entite: Entity): Promise<Entity>
  supprimer(id: string): Promise<void>
  /** Écrit un fichier binaire (enregistrement audio, pièce jointe) et rend son chemin relatif. */
  ecrireBinaire(chemin: string, octets: Uint8Array): Promise<string>
  lireBinaire(chemin: string): Promise<Uint8Array>
  /**
   * Notifie des changements sur disque. Renvoie la fonction de désabonnement.
   *
   * Les événements portent les chemins touchés : c'est ce qui permet de
   * réindexer au coup par coup plutôt que de relire tout le coffre.
   * L'adaptateur filtre ses propres écritures.
   */
  surveiller(rappel: (evenements: EvenementCoffre[]) => void): Promise<() => void>
}

/**
 * Champs interrogeables. Liste fermée : `Critere` étant écrit par l'utilisateur
 * dans ses notes, aucun nom de colonne arbitraire ne doit atteindre le SQL
 * (ADR-0006).
 */
export const CHAMPS = [
  'type', 'titre', 'statut', 'projet', 'origine', 'contexte',
  'debut', 'echeance', 'date', 'cree', 'modifie',
] as const
export type Champ = (typeof CHAMPS)[number]

export interface Tri {
  champ: Champ
  sens: 'asc' | 'desc'
}

/**
 * Seule porte d'entrée aux données (ADR-0006). Déclaratif et sérialisable :
 * aucun SQL n'est exposé, ni aux blocs de requête ni aux cellules de code.
 */
export interface Critere {
  /** Recherche plein texte sur le titre et le contenu. */
  texte?: string
  types?: EntityType[]
  project?: string
  /** Contexte de travail. Absent : tous contextes. */
  context?: string
  statuts?: string[]
  tags?: string[]
  /** Borne basse incluse sur un champ date. */
  depuis?: { champ: Champ; valeur: string }
  /** Borne haute incluse sur un champ date. */
  jusqu?: { champ: Champ; valeur: string }
  trier?: Tri[]
  limite?: number
}

export type Agregat = 'compte' | 'somme' | 'moyenne' | 'min' | 'max'

export interface CritereAgrege extends Critere {
  grouperPar: Champ
  /** Par défaut `compte`. */
  agregat?: Agregat
  /** Champ agrégé. Requis sauf pour `compte`. */
  sur?: Champ
}

export interface Groupe {
  /** `null` quand le champ de groupement n'est pas renseigné. */
  cle: string | null
  valeur: number
}

export interface Resultat {
  entite: Entity
  /** Score de pertinence, convention : plus haut est meilleur. */
  score: number
  /**
   * Extrait du content autour des correspondances, les passages trouvés
   * encadrés par les marques de `adapters/tauri/sql.ts`.
   */
  extrait?: string
}

/**
 * Index reconstructible (ADR-0001). Ne détient aucun état critique :
 * `reconstruire()` doit toujours pouvoir repartir du seul coffre.
 */
export interface IndexPort {
  /**
   * Choisit l'index d'un coffre. Chaque coffre a le sien : mélanger leurs
   * entités rendrait les indicateurs faux sans que rien ne le signale.
   */
  utiliser(cle: string): Promise<void>
  reconstruire(entites: Entity[]): Promise<void>
  majEntite(entite: Entity): Promise<void>
  retirer(id: string): Promise<void>
  /** Recherche plein texte (FTS5). */
  chercher(critere: Critere): Promise<Resultat[]>
  /** Agrégation, calculée en SQL : les pages custom ne chargent pas tout le coffre. */
  agreger(critere: CritereAgrege): Promise<Groupe[]>
  /** Recherche sémantique : embeddings en BLOB, cosinus en TS (ADR-0005). */
  chercherSemantique(texte: string, limite?: number): Promise<Resultat[]>
  /** Entités dont le content pointe vers `id` via un wikilink. */
  retroliens(id: string): Promise<Entity[]>
}

export interface Peripherique {
  id: string
  nom: string
  /** Vrai pour un périphérique virtuel type BlackHole, qui porte le son système. */
  sonSysteme: boolean
}

export interface EtatCapture {
  enCours: boolean
  /** Durée écoulée en secondes. */
  duree: number
  /** Niveau instantané entre 0 et 1, pour un indicateur visuel. */
  niveau: number
}

/**
 * Capture audio. Micro et son système passent tous deux par `getUserMedia` :
 * BlackHole présente le son système comme un périphérique d'entrée ordinaire
 * (ADR-0005).
 */
export interface AudioPort {
  peripheriques(): Promise<Peripherique[]>
  /** Démarre la capture. `ids` permet de mixer micro et son système. */
  demarrer(ids: string[]): Promise<void>
  /** Arrête et renvoie le chemin de l'enregistrement écrit dans le coffre. */
  arreter(): Promise<string>
  etat(): EtatCapture
}

export interface Segment {
  start: number
  fin: number
  texte: string
  /** Renseigné seulement si la diarisation est active. Hors v1 (ADR-0003). */
  locuteur?: string
}

/** whisper.cpp en sidecar (ADR-0005). */
export interface TranscriberPort {
  transcrire(
    cheminAudio: string,
    options?: { langue?: string; progression?: (part: number) => void },
  ): Promise<Segment[]>
}

export interface Extraction {
  resume: string
  actions: { title: string; due?: string; assigneA?: string }[]
  decisions: { title: string; context: string; choice: string; consequences: string }[]
  participants: string[]
}

export type MoteurExtraction = 'ollama' | 'claude'

/**
 * Extraction des actions et décisions depuis une transcription.
 * Deux implémentations sélectionnables au runtime (ADR-0004).
 */
export interface ExtractorPort {
  moteursDisponibles(): Promise<MoteurExtraction[]>
  extraire(transcription: string, moteur: MoteurExtraction): Promise<Extraction>
}

/** Ouverture d'un document dans son application native. Sans équivalent web (ADR-0002). */
export interface ShellPort {
  ouvrirChemin(chemin: string): Promise<void>
  ouvrirUrl(url: string): Promise<void>
  /** Révèle le fichier dans le Finder. */
  reveler(chemin: string): Promise<void>
  /**
   * Ouvre un dossier dans un éditeur de code.
   *
   * Le chemin peut commencer par `~/` : c'est l'adaptateur qui le résout,
   * le répertoire personnel n'étant pas connu du front.
   */
  ouvrirProjet(chemin: string, editeur: EditeurCode): Promise<void>
  /**
   * Préfixe d'URL permettant au webview de lire un fichier du coffre.
   *
   * Un `<img src="images/a.png">` ne charge rien dans un webview Tauri : il
   * faut passer par le protocole `asset:`. On résout le préfixe une fois, puis
   * l'interface concatène — plutôt qu'un aller-retour par image.
   */
  urlCoffre(): Promise<string>
}

export interface Sortie {
  stdout: string
  stderr: string
  code: number
  /** Durée d'exécution en millisecondes. */
  duree: number
}

/** Exécution d'une cellule de code. Deno en sidecar, sans état entre cellules (ADR-0003). */
export interface RunnerPort {
  /** `permissions` suit la convention Deno : `net`, `read`, `write`. Vide = tout refusé. */
  executer(
    code: string,
    langage: 'typescript' | 'javascript',
    permissions?: string[],
  ): Promise<Sortie>
}

/**
 * Raccourci global ouvrant la fenêtre de capture rapide.
 *
 * Passe par un port comme le reste : l'application n'a pas le droit de parler
 * à Tauri directement (ADR-0002), même pour un raccourci.
 */
export interface CapturePort {
  /** Enregistre la combinaison. Remplace la précédente s'il y en avait une. */
  activer(combinaison: string): Promise<void>
  desactiver(): Promise<void>
}

/**
 * Récupération d'un calendrier publié en iCalendar.
 *
 * Un port à part plutôt qu'un `fetch` dans l'interface : la destination est
 * contrainte par les capacités Tauri, et le front n'a pas le droit de sortir
 * du bac (ADR-0002).
 */
export interface CalendrierPort {
  /** Rend le flux ICS brut. Lève si l'hôte n'est pas autorisé. */
  recuperer(url: string): Promise<string>
}

export interface Platform {
  vault: VaultPort
  index: IndexPort
  audio: AudioPort
  transcriber: TranscriberPort
  extractor: ExtractorPort
  shell: ShellPort
  runner: RunnerPort
  capture: CapturePort
  calendrier: CalendrierPort
}
