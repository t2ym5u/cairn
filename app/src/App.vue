<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { creerPlatform } from './adapters'
import { inventaireTags, renommerTag } from './domain/champs'
import { fusionner, reconcilierOnglets, retirer } from './domain/coffre'
import { analyserIcs, type EvenementCalendrier } from './domain/calendrier'
import { corpsAction, type Esquisse } from './domain/extraction-entites'
import { cheminJoint, markdownJoint } from './domain/fichiers'
import { appliquerModele, modeles as relever, modelesDeBloc } from './domain/modeles'
import {
  actionDepuisNote,
  dossiersExistants,
  identifiant,
  nouvelleEntite,
} from './domain/creation'
import { remplacerLiens } from './domain/renommage'
import type { Entity, Meeting, EntityType } from './domain/types'
import {
  appliquer,
  charger,
  DEFAUTS,
  enregistrer as enregistrerReglages,
  type Reglages,
} from './domain/reglages'
import type { EvenementCoffre, Platform } from './ports'
import { fournirReglages } from './ui/reglages-contexte'
import Enregistreur from './ui/Enregistreur.vue'
import GestionTags from './ui/GestionTags.vue'
import ReglagesPanneau from './ui/Reglages.vue'
import NoteVue from './ui/NoteVue.vue'
import logo from './assets/cairn.svg?raw'
import Agenda from './ui/Agenda.vue'
import Coffres from './ui/Coffres.vue'
import Contexte from './ui/Contexte.vue'
import Decisions from './ui/Decisions.vue'
import Gantt from './ui/Gantt.vue'
import NouvelleNote from './ui/NouvelleNote.vue'
import Resume from './ui/Resume.vue'
import Recherche from './ui/Recherche.vue'
import Onglets from './ui/Onglets.vue'
import Sidebar from './ui/Sidebar.vue'
import TableauDeBord from './ui/TableauDeBord.vue'

const reglages = ref<Reglages>(charger())
const reglagesOuverts = ref(false)
fournirReglages(reglages)

// Appliqué immédiatement et à chaque changement : le thème ne doit jamais
// attendre un rechargement.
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

/** Identifiants des notes ouvertes, dans l'ordre des onglets. */
const ouverts = ref<string[]>([])
const actif = ref<string>()
/**
 * Contexte de travail filtrant les vues. `''` = tous, `__sans` = sans contexte.
 *
 * `entites` reste **complet** : la résolution des wikilinks et l'index doivent
 * voir tout le coffre, sinon un lien vers une note d'un autre contexte casserait.
 */
const contexteActif = ref('')

const entitesVisibles = computed(() => {
  if (!contexteActif.value) return entites.value
  if (contexteActif.value === '__sans') return entites.value.filter((e) => !e.contexte)
  return entites.value.filter((e) => e.contexte === contexteActif.value)
})

type VuePrincipale = 'tableau' | 'agenda' | 'gantt' | 'decisions' | 'recherche'
const vuePrincipale = ref<VuePrincipale>('tableau')

function naviguer(v: VuePrincipale) {
  vuePrincipale.value = v
  actif.value = undefined
}
const sidebar = ref<InstanceType<typeof Sidebar>>()

/**
 * Montre la note courante dans l'arborescence. Déplie le panneau si besoin —
 * sinon le bouton ne ferait rien de visible.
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

/** Relecture complète du coffre. Réservée à l'ouverture : elle est coûteuse. */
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
 * Applique les changements du disque **au coup par coup**.
 *
 * Relire tout le coffre et reconstruire tout l'index à chaque enregistrement
 * rendait l'application inutilisable dès quelques milliers de notes : une
 * frappe coûtait des milliers de lectures disque et d'insertions SQL.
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
      // Un fichier disparu entre la notification et la lecture : rien à faire.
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

/** Une note disparue du coffre ne doit pas laisser un onglet fantôme. */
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
 * Bascule vers un coffre connu : on repointe la racine **et** l'index.
 * Laisser l'index du coffre précédent ferait des indicateurs faux en silence.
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

/** Ajoute un coffre par le sélecteur de dossier natif, puis l'ouvre. */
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
 * Résout une cible de wikilink. Un lien peut désigner un chemin avec ou sans
 * `.md`, ou simplement un titre — c'est la convention Obsidian.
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
    // Activer le voisin de gauche, sinon celui de droite, sinon le tableau de bord.
    actif.value = ouverts.value[i - 1] ?? ouverts.value[i] ?? undefined
  }
}

async function enregistrer(entite: Entity) {
  try {
    const ecrite = await platform.value!.vault.ecrire(entite)
    await platform.value!.index.majEntite(ecrite)
    // Mise à jour locale plutôt que relecture complète : le surveillant du
    // coffre va se déclencher, inutile de recharger deux fois.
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
 * Un enregistrement terminé crée aussitôt une réunion qui le porte : sans quoi
 * le fichier audio resterait orphelin dans le coffre.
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

/** ⌘\\ plie et déplie le panneau, comme dans la plupart des éditeurs. */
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

/** (Dés)enregistre le raccourci global selon les réglages. */
async function majRaccourciCapture() {
  const p = platform.value
  if (!p) return
  try {
    if (reglages.value.captureRapide) await p.capture.activer(reglages.value.raccourciCapture)
    else await p.capture.desactiver()
    erreur.value = undefined
  } catch (e) {
    // Une combinaison déjà prise par le système est une erreur utilisateur,
    // pas un plantage : on le dit et l'application continue.
    signaler(e)
  }
}

watch(
  () => [reglages.value.captureRapide, reglages.value.raccourciCapture],
  () => void majRaccourciCapture(),
)

/** Transforme un passage sélectionné en action rattachée à sa source. */
async function creerActionDepuis(source: Entite, passage: string) {
  try {
    const esquisse = actionDepuisNote(passage, {
      id: source.id,
      titre: source.titre,
      type: source.type,
      projet: (source as { projet?: string }).projet,
    })
    const base = nouvelleEntite(
      'action',
      esquisse.titre,
      entites.value.map((e) => e.id),
    )
    const entite = {
      ...base,
      type: 'action',
      origine: 'note',
      projet: esquisse.projet,
      contenu: esquisse.contenu,
    } as Entite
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
 * Crée de vraies entités depuis une extraction relue.
 *
 * C'est l'étape qui ferme la boucle : tant que l'extraction restait du
 * Markdown, une action issue d'une réunion n'entrait dans aucun indicateur.
 * Chaque entité pointe vers sa réunion et hérite de son project.
 */
async function creerDepuisExtraction(meeting: Meeting, esquisses: Esquisse[]) {
  try {
    const plat = platform.value!
    const project = meeting.projects[0]
    // Les identifiants pris sont suivis localement : les entités créées dans
    // cette boucle ne sont pas encore dans `entites`.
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
              content: `Issu de [[${reunion.id.replace(/\.md$/i, '')}]].\n`,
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
 * Écrit des fichiers déposés ou collés dans le coffre, puis insère leur
 * Markdown. Le chemin reste **relatif** : la note demeure lisible ailleurs.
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
 * Renomme une note et, si son chemin change, **réécrit tous les links qui la
 * visent**. Sans cette réécriture, déplacer une note casserait silencieusement
 * chaque référence vers elle.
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

    // Relever les référents AVANT de déplacer : après, l'index ne les
    // retrouverait plus par l'ancien identifiant.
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
 * Renomme ou fusionne un tag dans tout le coffre. Une cible vide le supprime.
 * Seules les notes réellement concernées sont réécrites.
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
 * Récupère les calendriers actifs sur une fenêtre de deux mois.
 *
 * Un calendrier en échec n'empêche pas les autres : son erreur est relevée à
 * part et montrée dans l'agenda, là où elle est utile.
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
