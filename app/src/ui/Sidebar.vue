<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import type { Entity, EntityType } from '../domain/types'
import type { IndexPort } from '../ports'

const props = defineProps<{
  entities: Entity[]
  index: IndexPort
  selected?: string
  vueActive?: View
}>()
const emit = defineEmits<{ choose: [id: string]; navigate: [view: View] }>()

type View = 'tableau' | 'agenda' | 'gantt' | 'decisions' | 'recherche'

const VUES: { key: View; label: string }[] = [
  { key: 'tableau', label: 'Tableau de bord' },
  { key: 'agenda', label: 'Agenda' },
  { key: 'gantt', label: 'Gantt' },
  { key: 'decisions', label: 'Décisions' },
  { key: 'recherche', label: 'Recherche' },
]

const SECTIONS: { type: EntityType; label: string }[] = [
  { type: 'projet', label: 'Projets' },
  { type: 'action', label: 'Actions' },
  { type: 'reunion', label: 'Réunions' },
  { type: 'decision', label: 'Décisions' },
  { type: 'note', label: 'Notes' },
  { type: 'personne', label: 'Personnes' },
]

type Tri = 'titre' | 'cree' | 'modifie' | 'echeance'

const TRIS: { key: Tri; label: string }[] = [
  { key: 'modifie', label: 'Modifié' },
  { key: 'cree', label: 'Créé' },
  { key: 'echeance', label: 'Échéance' },
  { key: 'titre', label: 'Titre' },
]

const nav = ref<HTMLElement>()
const search = ref('')
const view = ref<'type' | 'dossier'>('type')
const tri = ref<Tri>('modifie')
const descendant = ref(true)
const results = ref<Entity[] | null>(null)
const error = ref<string>()
const replies = ref(new Set<string>())

// La recherche passe par l'index (FTS5 en natif), pas par un filtre local :
// c'est elle qui devra tenir sur un coffre de plusieurs milliers de notes.
watch(search, async (q) => {
  const text = q.trim()
  if (!text) {
    results.value = null
    error.value = undefined
    return
  }
  try {
    const r = await props.index.chercher({ text, limite: 60 })
    results.value = r.map((x) => x.entity)
    error.value = undefined
  } catch (e) {
    results.value = []
    error.value = e instanceof Error ? e.message : String(e)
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

const sort = (list: Entity[]): Entity[] => {
  const sorties = [...list].sort(comparer)
  // Le tri par title reste alphabétique ascendant : l'inverser n'a pas de sens.
  return descendant.value && tri.value !== 'titre' ? sorties.reverse() : sorties
}

interface Groupe {
  key: string
  label: string
  entities: Entity[]
}

const parType = (): Groupe[] =>
  SECTIONS.map((s) => ({
    key: s.type,
    label: s.label,
    entities: sort(props.entities.filter((e) => e.type === s.type)),
  })).filter((g) => g.entities.length > 0)

/** Regroupe sur le dossier parent. Une note à la racine tombe dans « / ». */
const parDossier = (): Groupe[] => {
  const seaux = new Map<string, Entity[]>()
  for (const e of props.entities) {
    const d = e.id.split('/').slice(0, -1).join('/') || '/'
    seaux.set(d, [...(seaux.get(d) ?? []), e])
  }
  return [...seaux]
    .sort(([a], [b]) => a.localeCompare(b, 'fr'))
    .map(([key, list]) => ({ key, label: key, entities: sort(list) }))
}

const groupes = computed(() => (view.value === 'type' ? parType() : parDossier()))

/**
 * Révèle une note dans l'arborescence : efface le filtre, déplie la section qui
 * la contient, puis l'amène dans le champ de vision.
 */
async function reveler(id: string) {
  search.value = ''
  const entity = props.entities.find((e) => e.id === id)
  if (!entity) return
  const key = view.value === 'type' ? entity.type : id.split('/').slice(0, -1).join('/') || '/'
  const s = new Set(replies.value)
  s.delete(key)
  replies.value = s
  // Attendre le rendu : l'élément n'existe pas tant que la section est repliée.
  await nextTick()
  nav.value
    ?.querySelector(`[data-id="${CSS.escape(id)}"]`)
    ?.scrollIntoView({ block: 'center', behavior: 'smooth' })
}

defineExpose({ reveler })

const toggle = (key: string) => {
  const s = new Set(replies.value)
  s.has(key) ? s.delete(key) : s.add(key)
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
        :key="v.key"
        class="mb-0.5 w-full rounded-md px-2 py-1 text-left text-sm hover:bg-survol"
        :class="!selected && vueActive === v.key ? 'bg-survol font-medium' : ''"
        @click="emit('navigate', v.key)"
      >{{ v.label }}</button>
      <div class="mb-2" />
      <input
        v-model="search"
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
 view === v
 ? 'bg-actif'
              : 'hover:bg-survol'
          "
          @click="view = v"
        >{{ v === 'type' ? 'Par type' : 'Par dossier' }}</button>
      </div>

      <div class="mt-2 flex items-center gap-1">
        <select
          v-model="tri"
          class="min-w-0 flex-1 rounded-md border border-forte bg-transparent px-1.5 py-1 text-xs outline-none"
          title="Trier par"
        >
          <option v-for="t in TRIS" :key="t.key" :value="t.key">{{ t.label }}</option>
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
      <p v-if="error" class="px-2 py-3 text-xs text-alerte">
        {{ error }}
      </p>

      <template v-else-if="results">
        <div class="flex items-baseline justify-between px-2 py-1">
          <p class="text-xs text-doux">
            {{ results.length }} résultat{{ results.length > 1 ? 's' : '' }}
          </p>
          <button
            class="text-xs text-lien underline-offset-2 hover:underline"
            @click="emit('navigate', 'recherche')"
          >tout voir</button>
        </div>
        <button
          v-for="e in results"
          :key="e.id"
          class="block w-full truncate rounded px-2 py-1 text-left text-sm hover:bg-survol"
          :class="e.id === selected ? 'bg-survol' : ''"
          @click="emit('choose', e.id)"
        >
          {{ e.title }}
          <span class="ml-1 text-xs text-faible">{{ e.type }}</span>
        </button>
      </template>

      <template v-else>
        <section v-for="g in groupes" :key="g.key" class="mb-1">
          <button
            class="flex w-full items-center gap-1 rounded px-2 py-1 text-left text-xs font-semibold text-doux hover:bg-survol"
            @click="toggle(g.key)"
          >
            <span class="inline-block w-3 shrink-0">{{ replies.has(g.key) ? '›' : '⌄' }}</span>
            <span class="min-w-0 flex-1 truncate font-mono">{{ g.label }}</span>
            <span class="shrink-0 tabular-nums text-faible">{{ g.entities.length }}</span>
          </button>
          <button
            v-for="e in replies.has(g.key) ? [] : g.entities"
            :key="e.id"
            :data-id="e.id"
            class="flex w-full items-baseline gap-2 rounded py-1 pl-6 pr-2 text-left text-sm hover:bg-survol"
            :class="e.id === selected ? 'bg-survol' : ''"
            @click="emit('choose', e.id)"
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
