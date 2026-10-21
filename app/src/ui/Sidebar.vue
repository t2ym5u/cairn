<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import type { Entity, EntityType } from '../domain/types'
import type { IndexPort } from '../ports'

const props = defineProps<{
  entites: Entity[]
  index: IndexPort
  selection?: string
  vueActive?: Vue
}>()
const emit = defineEmits<{ choisir: [id: string]; naviguer: [vue: Vue] }>()

type Vue = 'tableau' | 'agenda' | 'gantt' | 'decisions' | 'recherche'

const VUES: { cle: Vue; libelle: string }[] = [
  { cle: 'tableau', libelle: 'Tableau de bord' },
  { cle: 'agenda', libelle: 'Agenda' },
  { cle: 'gantt', libelle: 'Gantt' },
  { cle: 'decisions', libelle: 'Décisions' },
  { cle: 'recherche', libelle: 'Recherche' },
]

const SECTIONS: { type: EntityType; libelle: string }[] = [
  { type: 'projet', libelle: 'Projets' },
  { type: 'action', libelle: 'Actions' },
  { type: 'reunion', libelle: 'Réunions' },
  { type: 'decision', libelle: 'Décisions' },
  { type: 'note', libelle: 'Notes' },
  { type: 'personne', libelle: 'Personnes' },
]

type Tri = 'titre' | 'cree' | 'modifie' | 'echeance'

const TRIS: { cle: Tri; libelle: string }[] = [
  { cle: 'modifie', libelle: 'Modifié' },
  { cle: 'cree', libelle: 'Créé' },
  { cle: 'echeance', libelle: 'Échéance' },
  { cle: 'titre', libelle: 'Titre' },
]

const nav = ref<HTMLElement>()
const recherche = ref('')
const vue = ref<'type' | 'dossier'>('type')
const tri = ref<Tri>('modifie')
const descendant = ref(true)
const resultats = ref<Entity[] | null>(null)
const erreur = ref<string>()
const replies = ref(new Set<string>())

// La recherche passe par l'index (FTS5 en natif), pas par un filtre local :
// c'est elle qui devra tenir sur un coffre de plusieurs milliers de notes.
watch(recherche, async (q) => {
  const texte = q.trim()
  if (!texte) {
    resultats.value = null
    erreur.value = undefined
    return
  }
  try {
    const r = await props.index.chercher({ texte, limite: 60 })
    resultats.value = r.map((x) => x.entite)
    erreur.value = undefined
  } catch (e) {
    resultats.value = []
    erreur.value = e instanceof Error ? e.message : String(e)
  }
})

/**
 * Les entités sans valeur pour le critère de tri — une note sans échéance —
 * sont renvoyées en fin de liste quel que soit le sens, plutôt que de polluer
 * la tête du classement.
 */
function comparer(a: Entity, b: Entity): number {
  if (tri.value === 'titre') return a.title.localeCompare(b.title, 'fr')
  const va = (a as unknown as Record<string, unknown>)[tri.value]
  const vb = (b as unknown as Record<string, unknown>)[tri.value]
  if (!va && !vb) return a.title.localeCompare(b.title, 'fr')
  if (!va) return 1
  if (!vb) return -1
  return String(va).localeCompare(String(vb))
}

const trier = (liste: Entity[]): Entity[] => {
  const sorties = [...liste].sort(comparer)
  // Le tri par title reste alphabétique ascendant : l'inverser n'a pas de sens.
  return descendant.value && tri.value !== 'titre' ? sorties.reverse() : sorties
}

interface Groupe {
  cle: string
  libelle: string
  entites: Entity[]
}

const parType = (): Groupe[] =>
  SECTIONS.map((s) => ({
    cle: s.type,
    libelle: s.libelle,
    entites: trier(props.entites.filter((e) => e.type === s.type)),
  })).filter((g) => g.entites.length > 0)

/** Regroupe sur le dossier parent. Une note à la racine tombe dans « / ». */
const parDossier = (): Groupe[] => {
  const seaux = new Map<string, Entity[]>()
  for (const e of props.entites) {
    const d = e.id.split('/').slice(0, -1).join('/') || '/'
    seaux.set(d, [...(seaux.get(d) ?? []), e])
  }
  return [...seaux]
    .sort(([a], [b]) => a.localeCompare(b, 'fr'))
    .map(([cle, liste]) => ({ cle, libelle: cle, entites: trier(liste) }))
}

const groupes = computed(() => (vue.value === 'type' ? parType() : parDossier()))

/**
 * Révèle une note dans l'arborescence : efface le filtre, déplie la section qui
 * la contient, puis l'amène dans le champ de vision.
 */
async function reveler(id: string) {
  recherche.value = ''
  const entite = props.entites.find((e) => e.id === id)
  if (!entite) return
  const cle = vue.value === 'type' ? entite.type : id.split('/').slice(0, -1).join('/') || '/'
  const s = new Set(replies.value)
  s.delete(cle)
  replies.value = s
  // Attendre le rendu : l'élément n'existe pas tant que la section est repliée.
  await nextTick()
  nav.value
    ?.querySelector(`[data-id="${CSS.escape(id)}"]`)
    ?.scrollIntoView({ block: 'center', behavior: 'smooth' })
}

defineExpose({ reveler })

const basculer = (cle: string) => {
  const s = new Set(replies.value)
  s.has(cle) ? s.delete(cle) : s.add(cle)
  replies.value = s
}
</script>

<template>
  <aside
    class="flex h-full w-72 shrink-0 flex-col border-r border-bordure bg-surface"
  >
    <div class="border-b border-bordure p-3">
      <button
        v-for="v in VUES"
        :key="v.cle"
        class="mb-0.5 w-full rounded-md px-2 py-1 text-left text-sm hover:bg-survol"
        :class="!selection && vueActive === v.cle ? 'bg-survol font-medium' : ''"
        @click="emit('naviguer', v.cle)"
      >{{ v.libelle }}</button>
      <div class="mb-2" />
      <input
        v-model="recherche"
        type="search"
        placeholder="Filtrer…"
        class="w-full rounded-md border border-forte bg-transparent px-2 py-1.5 text-sm outline-none placeholder:text-faible focus:border-focus"
      />

      <div class="mt-2 flex rounded-md border border-forte">
        <button
          v-for="v in (['type', 'dossier'] as const)"
          :key="v"
          class="flex-1 py-1 text-xs first:rounded-l-md last:rounded-r-md"
          :class="
 vue === v
 ? 'bg-actif'
              : 'hover:bg-survol'
          "
          @click="vue = v"
        >{{ v === 'type' ? 'Par type' : 'Par dossier' }}</button>
      </div>

      <div class="mt-2 flex items-center gap-1">
        <select
          v-model="tri"
          class="min-w-0 flex-1 rounded-md border border-forte bg-transparent px-1.5 py-1 text-xs outline-none"
          title="Trier par"
        >
          <option v-for="t in TRIS" :key="t.cle" :value="t.cle">{{ t.libelle }}</option>
        </select>
        <button
          class="rounded-md border border-forte px-2 py-1 text-xs hover:bg-survol disabled:opacity-40"
          :disabled="tri === 'titre'"
          :title="descendant ? 'Plus récent d\'abord' : 'Plus ancien d\'abord'"
          @click="descendant = !descendant"
        >{{ descendant ? '↓' : '↑' }}</button>
      </div>
    </div>

    <nav ref="nav" class="flex-1 overflow-y-auto p-2">
      <p v-if="erreur" class="px-2 py-3 text-xs text-alerte">
        {{ erreur }}
      </p>

      <template v-else-if="resultats">
        <div class="flex items-baseline justify-between px-2 py-1">
          <p class="text-xs text-doux">
            {{ resultats.length }} résultat{{ resultats.length > 1 ? 's' : '' }}
          </p>
          <button
            class="text-xs text-lien underline-offset-2 hover:underline"
            @click="emit('naviguer', 'recherche')"
          >tout voir</button>
        </div>
        <button
          v-for="e in resultats"
          :key="e.id"
          class="block w-full truncate rounded px-2 py-1 text-left text-sm hover:bg-survol"
          :class="e.id === selection ? 'bg-survol' : ''"
          @click="emit('choisir', e.id)"
        >
          {{ e.title }}
          <span class="ml-1 text-xs text-faible">{{ e.type }}</span>
        </button>
      </template>

      <template v-else>
        <section v-for="g in groupes" :key="g.cle" class="mb-1">
          <button
            class="flex w-full items-center gap-1 rounded px-2 py-1 text-left text-xs font-semibold text-doux hover:bg-survol"
            @click="basculer(g.cle)"
          >
            <span class="inline-block w-3 shrink-0">{{ replies.has(g.cle) ? '›' : '⌄' }}</span>
            <span class="min-w-0 flex-1 truncate font-mono">{{ g.libelle }}</span>
            <span class="shrink-0 tabular-nums text-faible">{{ g.entites.length }}</span>
          </button>
          <button
            v-for="e in replies.has(g.cle) ? [] : g.entites"
            :key="e.id"
            :data-id="e.id"
            class="flex w-full items-baseline gap-2 rounded py-1 pl-6 pr-2 text-left text-sm hover:bg-survol"
            :class="e.id === selection ? 'bg-survol' : ''"
            @click="emit('choisir', e.id)"
          >
            <span class="min-w-0 flex-1 truncate">{{ e.title }}</span>
            <span
              v-if="tri !== 'titre'"
              class="shrink-0 font-mono text-[10px] text-faible"
            >{{ String((e as never)[tri] ?? '—').slice(0, 10) }}</span>
          </button>
        </section>
      </template>
    </nav>
  </aside>
</template>
