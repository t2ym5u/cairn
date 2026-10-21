<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { creerPlatform } from './adapters'
import { inventaireTags, renommerTag } from './domain/fields'
import { fusionner, reconcilierOnglets, retirer } from './domain/vault'
import { analyserIcs, type EvenementCalendrier } from './domain/calendar'
import { corpsAction, type Esquisse } from './domain/extraction-entities'
import { cheminJoint, markdownJoint } from './domain/attachments'
import { appliquerModele, modeles as relever, modelesDeBloc } from './domain/templates'
import {
  actionDepuisNote,
  dossiersExistants,
  identifiant,
  nouvelleEntite,
} from './domain/creation'
import { remplacerLiens } from './domain/rename'
import type { Entity, Meeting, EntityType } from './domain/types'
import {
  appliquer,
  charger,
  DEFAUTS,
  enregistrer as enregistrerReglages,
  type Reglages,
} from './domain/settings'
import type { EvenementCoffre, Platform } from './ports'
import { fournirReglages } from './ui/settings-context'
import Enregistreur from './ui/Recorder.vue'
import GestionTags from './ui/TagManager.vue'
import ReglagesPanneau from './ui/Settings.vue'
import NoteVue from './ui/NoteView.vue'
import logo from './assets/cairn.svg?raw'
import Agenda from './ui/Agenda.vue'
import Coffres from './ui/Vaults.vue'
import Contexte from './ui/AreaFilter.vue'
import Decisions from './ui/Decisions.vue'
import Gantt from './ui/Gantt.vue'
import NouvelleNote from './ui/NewNote.vue'
import Resume from './ui/Digest.vue'
import Recherche from './ui/Search.vue'
import Onglets from './ui/Tabs.vue'
import Sidebar from './ui/Sidebar.vue'
import TableauDeBord from './ui/Dashboard.vue'

const reglages = ref<Reglages>(charger())
const reglagesOuverts = ref(false)
fournirReglages(reglages)

// Applied at once and on every change: the theme must never wait for a
// reload.
watch(
  reglages,
  (r) => {
    appliquer(r, document.documentElement)
    enregistrerReglages(r)
  },
  { immediate: true, deep: true },
)

const majReglages = (patch: Partial<Reglages>) => {
  reglages.value = { ...reglages.value, ...patch }
}

const platform = shallowRef<Platform>()
const natif = ref(false)
const racine = ref<string | null>(null)
const entites = ref<Entity[]>([])
const erreur = ref<string>()

/** Identifiers of the open notes, in tab order. */
const ouverts = ref<string[]>([])
const actif = ref<string>()
/**
 * Area of work filtering the views. `''` means all, `__sans` means unassigned.
 *
 * `entites` stays **complete**: wikilink resolution and the index must see the
 * whole vault, otherwise a link to a note in another area would break.
 */
const contexteActif = ref('')

const entitesVisibles = computed(() => {
  if (!contexteActif.value) return entites.value
  if (contexteActif.value === '__sans') return entites.value.filter((e) => !e.area)
  return entites.value.filter((e) => e.area === contexteActif.value)
})

type VuePrincipale = 'tableau' | 'agenda' | 'gantt' | 'decisions' | 'recherche'
const vuePrincipale = ref<VuePrincipale>('tableau')

function naviguer(v: VuePrincipale) {
  vuePrincipale.value = v
  actif.value = undefined
}
const sidebar = ref<InstanceType<typeof Sidebar>>()

/**
 * Reveals the current note in the tree. Unfolds the sidebar when needed —
 * otherwise the button would do nothing visible.
 */
async function revelerCourante() {
  if (!actif.value) return
  if (reglages.value.sidebarPliee) {
    majReglages({ sidebarPliee: false })
    await nextTick()
  }
  sidebar.value?.reveler(actif.value)
}

const signaler = (e: unknown) => {
  erreur.value = e instanceof Error ? e.message : String(e)
}

/** Full re-read of the vault. Reserved for opening one: it is expensive. */
async function recharger() {
  if (!platform.value) return
  try {
    entites.value = await platform.value.vault.lister()
    racine.value = await platform.value.vault.racine()
    baseCoffre.value = await platform.value.shell.urlCoffre()
    await platform.value.index.reconstruire(entites.value)
    nettoyerOnglets()
    erreur.value = undefined
  } catch (e) {
    signaler(e)
  }
}

/**
 * Applies on-disk changes **one at a time**.
 *
 * Re-reading the whole vault and rebuilding the whole index on every save made
 * the application unusable past a few thousand notes: a keystroke cost
 * thousands of disk reads and SQL inserts.
 */
async function appliquerEvenements(evenements: EvenementCoffre[]) {
  if (!platform.value) return
  try {
    for (const evenement of evenements) {
      if (evenement.genre === 'suppression') {
        await platform.value.index.retirer(evenement.id)
        entites.value = retirer(entites.value, evenement.id)
        continue
      }
      const entite = await platform.value.vault.lire(evenement.id)
      // A file gone between the notification and the read: nothing to do.
      if (!entite) continue
      await platform.value.index.majEntite(entite)
      entites.value = fusionner(entites.value, entite)
    }
    nettoyerOnglets()
    erreur.value = undefined
  } catch (e) {
    signaler(e)
  }
}

/** A note gone from the vault must not leave a ghost tab behind. */
function nettoyerOnglets() {
  const r = reconcilierOnglets(
    ouverts.value,
    actif.value,
    entites.value.map((e) => e.id),
  )
  ouverts.value = r.ouverts
  actif.value = r.actif
}

/**
 * Switches to a known vault: both the root **and** the index are repointed.
 * Keeping the previous vault's index would make the indicators quietly wrong.
 */
async function ouvrirCoffre(id: string) {
  const coffre = reglages.value.coffres.find((c) => c.id === id)
  if (!coffre) return
  try {
    await platform.value!.vault.ouvrir(coffre.chemin)
    await platform.value!.index.utiliser(coffre.id)
    majReglages({ coffreActif: coffre.id })
    ouverts.value = []
    actif.value = undefined
    contexteActif.value = ''
    await recharger()
  } catch (e) {
    signaler(e)
  }
}

/** Adds a vault through the native folder picker, then opens it. */
async function ajouterCoffre() {
  try {
    const chemin = await platform.value!.vault.ouvrir()
    if (!chemin) return
    const connu = reglages.value.coffres.find((c) => c.chemin === chemin)
    const coffre = connu ?? {
      id: `c${Date.now().toString(36)}`,
      nom: chemin.split('/').pop() || 'Coffre',
      chemin,
    }
    if (!connu) majReglages({ coffres: [...reglages.value.coffres, coffre] })
    await platform.value!.index.utiliser(coffre.id)
    majReglages({ coffreActif: coffre.id })
    ouverts.value = []
    actif.value = undefined
    contexteActif.value = ''
    await recharger()
  } catch (e) {
    signaler(e)
  }
}

/**
 * Resolves a wikilink target. A link may name a path with or without `.md`,
 * or simply a title — that is the Obsidian convention.
 */
function resoudre(cible: string): string | undefined {
  const nu = cible.replace(/\.md$/i, '')
  return (
    entites.value.find(
      (e) => e.id === cible || e.id === `${nu}.md` || e.id.replace(/\.md$/i, '') === nu,
    )?.id ?? entites.value.find((e) => e.title === cible)?.id
  )
}

function choisir(cible: string) {
  const id = resoudre(cible)
  if (!id) {
    signaler(`Aucune note ne correspond à « ${cible} ».`)
    return
  }
  if (!ouverts.value.includes(id)) ouverts.value = [...ouverts.value, id]
  actif.value = id
  erreur.value = undefined
}

function fermer(id: string) {
  const i = ouverts.value.indexOf(id)
  ouverts.value = ouverts.value.filter((x) => x !== id)
  if (actif.value === id) {
    // Activate the left neighbour, else the right one, else the dashboard.
    actif.value = ouverts.value[i - 1] ?? ouverts.value[i] ?? undefined
  }
}

async function enregistrer(entite: Entity) {
  try {
    const ecrite = await platform.value!.vault.ecrire(entite)
    await platform.value!.index.majEntite(ecrite)
    // Local update rather than a full re-read: the vault watcher is about to
    // fire, so there is no point reloading twice.
    entites.value = fusionner(entites.value, ecrite)
    erreur.value = undefined
  } catch (e) {
    signaler(e)
  }
}

async function creer(type: EntityType, title: string, dossier?: string, modele?: string) {
  try {
    const base = nouvelleEntite(type, title, entites.value.map((e) => e.id), dossier)
    const gabarit = modele ? entites.value.find((e) => e.id === modele) : undefined
    const entite = gabarit
      ? { ...base, content: appliquerModele(gabarit.content, { title }) }
      : base
    const ecrite = await platform.value!.vault.ecrire(entite)
    await platform.value!.index.majEntite(ecrite)
    entites.value = fusionner(entites.value, ecrite)
    choisir(ecrite.id)
  } catch (e) {
    signaler(e)
  }
}

/**
 * A finished recording immediately creates a meeting to carry it: otherwise
 * the audio file would sit orphaned in the vault.
 */
async function surEnregistrement(chemin: string) {
  try {
    const title = `Réunion du ${new Date().toLocaleDateString('fr-FR')}`
    const base = nouvelleEntite('reunion', title, entites.value.map((e) => e.id))
    const entite: Entity = { ...base, type: 'reunion', audio: chemin } as Entity
    const ecrite = await platform.value!.vault.ecrire(entite)
    await platform.value!.index.majEntite(ecrite)
    entites.value = fusionner(entites.value, ecrite)
    choisir(ecrite.id)
  } catch (e) {
    signaler(e)
  }
}

/** ⌘\\ folds and unfolds the sidebar, as in most editors. */
function surRaccourci(e: KeyboardEvent) {
  if ((e.metaKey || e.ctrlKey) && e.key === '\\') {
    e.preventDefault()
    majReglages({ sidebarPliee: !reglages.value.sidebarPliee })
  }
}

onMounted(async () => {
  window.addEventListener('keydown', surRaccourci)
  const { platform: p, natif: n } = await creerPlatform()
  platform.value = p
  natif.value = n
  const coffre = reglages.value.coffres.find((c) => c.id === reglages.value.coffreActif)
  if (coffre) {
    await p.vault.ouvrir(coffre.chemin).catch(signaler)
    await p.index.utiliser(coffre.id)
  }
  await recharger()
  await p.vault.surveiller(appliquerEvenements)
  await majRaccourciCapture()
  void rafraichirCalendriers()
})

/** Registers or unregisters the global shortcut according to the settings. */
async function majRaccourciCapture() {
  const p = platform.value
  if (!p) return
  try {
    if (reglages.value.captureRapide) await p.capture.activer(reglages.value.raccourciCapture)
    else await p.capture.desactiver()
    erreur.value = undefined
  } catch (e) {
    // A combination already taken by the system is a user mistake, not a
    // crash: we say so and the application carries on.
    signaler(e)
  }
}

watch(
  () => [reglages.value.captureRapide, reglages.value.raccourciCapture],
  () => void majRaccourciCapture(),
)

/** Turns a selected passage into an action attached to its source. */
async function creerActionDepuis(source: Entity, passage: string) {
  try {
    const esquisse = actionDepuisNote(passage, {
      id: source.id,
      title: source.title,
      type: source.type,
      project: (source as { project?: string }).project,
    })
    const base = nouvelleEntite(
      'action',
      esquisse.title,
      entites.value.map((e) => e.id),
    )
    const entite = {
      ...base,
      type: 'action',
      origin: 'note',
      project: esquisse.project,
      content: esquisse.content,
    } as Entity
    const ecrite = await platform.value!.vault.ecrire(entite)
    await platform.value!.index.majEntite(ecrite)
    entites.value = fusionner(entites.value, ecrite)
    choisir(ecrite.id)
  } catch (e) {
    signaler(e)
  }
}

const baseCoffre = ref('')

/**
 * Creates real entities from a reviewed extraction.
 *
 * This is the step that closes the loop: while the extraction stayed Markdown,
 * an action coming out of a meeting entered no indicator at all. Each entity
 * points back to its meeting and inherits its project.
 */
async function creerDepuisExtraction(meeting: Meeting, esquisses: Esquisse[]) {
  try {
    const plat = platform.value!
    const project = meeting.projects[0]
    // Taken identifiers are tracked locally: entities created inside this loop
    // are not in `entites` yet.
    const pris = new Set(entites.value.map((e) => e.id))

    for (const esquisse of esquisses) {
      const base = nouvelleEntite(esquisse.genre, esquisse.title, pris)
      pris.add(base.id)

      const entite = (
        esquisse.genre === 'action'
          ? {
              ...base,
              type: 'action',
              status: 'a-faire',
              origin: 'reunion',
              meeting: meeting.id,
              project,
              due: esquisse.due,
              content: corpsAction(esquisse, meeting),
            }
          : {
              ...base,
              type: 'decision',
              date: meeting.date,
              meeting: meeting.id,
              project,
              context: esquisse.context,
              choice: esquisse.choice,
              consequences: esquisse.consequences,
              content: `Issu de [[${meeting.id.replace(/\.md$/i, '')}]].\n`,
            }
      ) as Entity

      const ecrite = await plat.vault.ecrire(entite)
      await plat.index.majEntite(ecrite)
      entites.value = fusionner(entites.value, ecrite)
    }
    erreur.value = undefined
  } catch (e) {
    signaler(e)
  }
}

/**
 * Writes dropped or pasted files into the vault, then inserts their Markdown.
 * The path stays **relative**: the note remains readable elsewhere.
 */
async function joindreFichiers(fichiers: File[], inserer: (markdown: string) => void) {
  try {
    const pris = new Set<string>()
    const lignes: string[] = []
    for (const fichier of fichiers) {
      const chemin = cheminJoint(fichier.type, fichier.name, pris)
      pris.add(chemin)
      const octets = new Uint8Array(await fichier.arrayBuffer())
      await platform.value!.vault.ecrireBinaire(chemin, octets)
      lignes.push(markdownJoint(chemin, fichier.type, fichier.name))
    }
    if (lignes.length) inserer(lignes.join('\n\n'))
    erreur.value = undefined
  } catch (e) {
    signaler(e)
  }
}

async function supprimerNote(id: string) {
  try {
    await platform.value!.vault.supprimer(id)
    await platform.value!.index.retirer(id)
    entites.value = retirer(entites.value, id)
    fermer(id)
    erreur.value = undefined
  } catch (e) {
    signaler(e)
  }
}

/**
 * Renames a note and, when its path changes, **rewrites every link pointing at
 * it**. Without that rewrite, moving a note would silently break every
 * reference to it.
 */
async function renommerNote(entite: Entity, title: string, dossier?: string) {
  try {
    const plat = platform.value!
    const pris = entites.value.filter((e) => e.id !== entite.id).map((e) => e.id)
    const nouvelId = identifiant(entite.type, title, pris, dossier)
    const deplace = nouvelId !== entite.id

    if (!deplace) {
      const ecrite = await plat.vault.ecrire({ ...entite, title })
      await plat.index.majEntite(ecrite)
      entites.value = fusionner(entites.value, ecrite)
      erreur.value = undefined
      return
    }

    // Collect the referrers BEFORE moving: afterwards the index can no longer
    // find them under the old identifier.
    const referents = await plat.index.retroliens(entite.id)

    const ecrite = await plat.vault.ecrire({ ...entite, id: nouvelId, title })
    await plat.vault.supprimer(entite.id)
    await plat.index.retirer(entite.id)
    await plat.index.majEntite(ecrite)
    entites.value = fusionner(retirer(entites.value, entite.id), ecrite)

    for (const referent of referents) {
      const content = remplacerLiens(referent.content, entite.id, nouvelId)
      if (content === referent.content) continue
      const maj = await plat.vault.ecrire({ ...referent, content })
      await plat.index.majEntite(maj)
      entites.value = fusionner(entites.value, maj)
    }

    ouverts.value = ouverts.value.map((id) => (id === entite.id ? nouvelId : id))
    if (actif.value === entite.id) actif.value = nouvelId
    erreur.value = undefined
  } catch (e) {
    signaler(e)
  }
}

/**
 * Renames or merges a tag across the whole vault. An empty target removes it.
 * Only the notes actually concerned are rewritten.
 */
async function renommerTagPartout(depuis: string, vers: string) {
  try {
    const touchees = entites.value.filter((e) => e.tags.includes(depuis))
    for (const e of touchees) {
      const ecrite = await platform.value!.vault.ecrire({
        ...e,
        tags: renommerTag(e.tags, depuis, vers),
      })
      await platform.value!.index.majEntite(ecrite)
      entites.value = fusionner(entites.value, ecrite)
    }
    erreur.value = undefined
  } catch (e) {
    signaler(e)
  }
}

const tagsConnus = computed(() => inventaireTags(entites.value).map((t) => t.tag))

const evenementsCalendrier = ref<EvenementCalendrier[]>([])
const erreursCalendrier = ref<string[]>([])

/**
 * Fetches the active calendars over a two-month window.
 *
 * One failing calendar does not stop the others: its error is collected
 * separately and shown in the agenda, where it is useful.
 */
async function rafraichirCalendriers() {
  const p = platform.value
  if (!p) return
  const actifs = reglages.value.calendriers.filter((c) => c.actif && c.url)
  if (!actifs.length) {
    evenementsCalendrier.value = []
    erreursCalendrier.value = []
    return
  }

  const depuis = new Date()
  depuis.setDate(depuis.getDate() - 7)
  const jusqu = new Date()
  jusqu.setMonth(jusqu.getMonth() + 2)

  const tous: EvenementCalendrier[] = []
  const erreurs: string[] = []
  for (const c of actifs) {
    try {
      tous.push(...analyserIcs(await p.calendrier.recuperer(c.url), c.nom, depuis, jusqu))
    } catch (e) {
      erreurs.push(`${c.nom} : ${e instanceof Error ? e.message : String(e)}`)
    }
  }
  evenementsCalendrier.value = tous
  erreursCalendrier.value = erreurs
}

watch(
  () => reglages.value.calendriers,
  () => void rafraichirCalendriers(),
  { deep: true },
)

const lesModeles = computed(() => relever(entites.value))
const lesBlocs = computed(() =>
  modelesDeBloc(lesModeles.value).map((m) => ({ id: m.id, nom: m.nom, content: m.content })),
)

const dossiers = computed(() => dossiersExistants(entites.value.map((e) => e.id)))

onBeforeUnmount(() => window.removeEventListener('keydown', surRaccourci))

const onglets = computed(() =>
  ouverts.value
    .map((id) => entites.value.find((e) => e.id === id))
    .filter((e): e is Entity => e !== undefined),
)
const courante = computed(() => entites.value.find((e) => e.id === actif.value))
</script>

<template>
  <div v-if="platform" class="flex h-full">
    <Sidebar
      v-if="!reglages.sidebarPliee"
      ref="sidebar"
      :entites="entitesVisibles"
      :index="platform.index"
      :selection="actif"
      :vue-active="vuePrincipale"
      @choisir="choisir"
      @naviguer="naviguer"
    />

    <div class="flex min-w-0 flex-1 flex-col">
      <header
        class="flex shrink-0 items-center gap-3 border-b border-bordure px-4 py-2"
      >
        <button
          class="shrink-0 rounded px-1.5 py-1 text-sm text-doux hover:bg-survol hover:text-texte"
          :title="`${reglages.sidebarPliee ? 'Afficher' : 'Masquer'} le panneau latéral (⌘\\)`"
          @click="majReglages({ sidebarPliee: !reglages.sidebarPliee })"
        >{{ reglages.sidebarPliee ? '▸' : '◂' }}</button>
        <button
          v-if="actif"
          class="shrink-0 rounded px-1.5 py-1 text-sm text-doux hover:bg-survol hover:text-texte"
          title="Afficher la note courante dans le panneau latéral"
          @click="revelerCourante"
        >◎</button>
        <span class="shrink-0 text-doux" title="Cairn" v-html="logo" />
        <Coffres
          v-if="natif && reglages.coffres.length"
          :coffres="reglages.coffres"
          :actif="reglages.coffreActif"
          @ouvrir="ouvrirCoffre"
          @ajouter="ajouterCoffre"
        />
        <Contexte
          :entites="entites"
          :actif="contexteActif"
          @changer="contexteActif = $event"
        />
        <p class="truncate font-mono text-xs text-doux">
          {{ racine ?? 'aucun coffre ouvert' }}
        </p>
        <div class="ml-auto flex shrink-0 items-center gap-2">
          <NouvelleNote :dossiers="dossiers" :modeles="lesModeles" @creer="creer" />
          <GestionTags :entites="entites" @renommer="renommerTagPartout" />
          <Enregistreur
            v-if="reglages.audio"
            :audio="platform.audio"
            @termine="surEnregistrement"
          />
          <button
            class="rounded-md border border-forte px-2.5 py-1 text-sm hover:bg-survol"
            title="Réglages"
            @click="reglagesOuverts = true"
          >⚙</button>
        </div>
        <span
          class="shrink-0 rounded-full px-2 py-0.5 text-xs font-medium"
          :class="
 natif
 ? 'bg-succes-fond text-succes'
              : 'bg-actif text-texte'
          "
        >{{ natif ? 'Tauri' : 'adaptateur factice' }}</span>
        <button
          v-if="natif && !reglages.coffres.length"
          class="shrink-0 rounded-md border border-forte px-3 py-1 text-sm hover:bg-survol"
          @click="ajouterCoffre"
        >Ouvrir un coffre</button>
      </header>

      <Onglets
        :onglets="onglets"
        :actif="actif"
        @activer="actif = $event"
        @fermer="fermer"
      />

      <p
        v-if="erreur"
        class="shrink-0 border-b border-erreur-bordure bg-erreur-fond px-4 py-2 text-sm text-erreur"
      >{{ erreur }}</p>

      <main class="min-h-0 flex-1 overflow-y-auto">
        <NoteVue
          v-if="courante"
          :key="courante.id"
          :entite="courante"
          :entites="entites"
          :tags-connus="tagsConnus"
          :index="platform.index"
          :shell="platform.shell"
          :runner="platform.runner"
          :transcriber="platform.transcriber"
          :extractor="platform.extractor"
          :blocs="lesBlocs"
          :base="baseCoffre"
          @choisir="choisir"
          @joindre="joindreFichiers"
          @creer-depuis-extraction="creerDepuisExtraction"
          @enregistrer="enregistrer"
          @renommer="(t, d) => renommerNote(courante!, t, d)"
          @supprimer="supprimerNote(courante!.id)"
          @action-depuis-selection="creerActionDepuis(courante!, $event)"
        />
        <Recherche
          v-else-if="vuePrincipale === 'recherche'"
          :index="platform.index"
          :entites="entitesVisibles"
          :context="contexteActif"
          @choisir="choisir"
        />
        <Agenda
          v-else-if="vuePrincipale === 'agenda'"
          :entites="entitesVisibles"
          :evenements="evenementsCalendrier"
          :erreurs="erreursCalendrier"
          @choisir="choisir"
          @rafraichir="rafraichirCalendriers"
        />
        <Gantt
          v-else-if="vuePrincipale === 'gantt'"
          :entites="entitesVisibles"
          @choisir="choisir"
        />
        <Decisions
          v-else-if="vuePrincipale === 'decisions'"
          :entites="entitesVisibles"
          @choisir="choisir"
        />
        <TableauDeBord v-else :entites="entitesVisibles" @choisir="choisir">
          <Resume :entites="entitesVisibles" @agenda="naviguer('agenda')" />
        </TableauDeBord>
      </main>
    </div>

    <ReglagesPanneau
      v-model:ouvert="reglagesOuverts"
      :reglages="reglages"
      @maj="majReglages"
      @reinitialiser="reglages = { ...DEFAUTS }"
    />
  </div>
</template>
