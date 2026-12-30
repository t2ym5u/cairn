<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { tagInventory } from '../domain/fields'
import { TYPES, type Entity, type EntityType } from '../domain/types'
import { cutExcerpt } from '../domain/search'
import type { Criterion, EmbedderPort, EmptyField, IndexPort, SearchHit } from '../ports'
import type { BulkField } from '../domain/bulk'
import BulkBar from './BulkBar.vue'
import { useT } from './i18n-context'
import { messageOf } from '../domain/errors'

const t = useT()

const props = defineProps<{
  index: IndexPort
  entities: Entity[]
  context?: string
  /** Absent when semantic search is switched off. */
  embedder?: EmbedderPort
  bulkSet: (ids: string[], field: BulkField, value: string) => Promise<boolean>
}>()
const emit = defineEmits<{ choose: [id: string] }>()

const text = ref('')
const types = ref<EntityType[]>([])
const tags = ref<string[]>([])
const project = ref('')
const depuis = ref('')
const jusqu = ref('')
/** « Without a subject », « without a due date »: what an import leaves behind. */
const sans = ref<EmptyField[]>([])
const results = ref<SearchHit[]>([])
const error = ref<string>()
const search = ref(false)

/**
 * Two modes, one field.
 *
 * « Mots » queries FTS5, « Sens » the vectors. The filters — type, tag,
 * project, dates — apply to the first only: a filter on a vector search would
 * narrow an already approximate ranking and give the illusion of a precision
 * it does not have.
 */
const byDirection = ref(false)

const allTags = computed(() => tagInventory(props.entities))
const projects = computed(() =>
  props.entities
    .filter((e) => e.type === 'projet')
    .sort((a, b) => a.title.localeCompare(b.title, 'fr')),
)

const criterion = computed<Criterion>(() => ({
  text: text.value.trim() || undefined,
  types: types.value.length ? types.value : undefined,
  tags: tags.value.length ? tags.value : undefined,
  project: project.value || undefined,
  sans: sans.value.length ? sans.value : undefined,
  // `__sans` has no SQL translation: that filtering already happened upstream.
  context: props.context && props.context !== '__sans' ? props.context : undefined,
  depuis: depuis.value ? { field: 'modifie', value: depuis.value } : undefined,
  jusqu: jusqu.value ? { field: 'modifie', value: jusqu.value } : undefined,
  // The cap the SQL itself holds. At 200, « everything without a subject »
  // stopped short on a converted vault of 254 — and a selection taken from
  // a truncated list silently leaves the rest behind.
  limite: 1000,
}))

const active = computed(() => {
  const c = criterion.value
  return !!(c.text || c.types || c.tags || c.project || c.sans || c.depuis || c.jusqu)
})

let token = 0

// The mode and the criterion trigger the same search: switching mode does
// not change what is being looked for, only how.
// The entities are watched too: after attaching a selection to a subject,
// « without a subject » must stop listing it.
watch(
  [criterion, byDirection, () => props.entities],
  async ([c]) => {
    if (!active.value) {
      results.value = []
      error.value = undefined
      return
    }
    const mine = ++token
    search.value = true
    try {
      const r =
        byDirection.value && props.embedder
          ? await props.index.chercherSemantique(
              (await props.embedder.plonger([text.value]))[0],
            )
          : await props.index.chercher(c)
      // An older query must not overwrite a newer one.
      if (mine === token) {
        results.value = r
        error.value = undefined
      }
    } catch (e) {
      if (mine === token) {
        results.value = []
        error.value = messageOf(e, t)
      }
    } finally {
      if (mine === token) search.value = false
    }
  },
  { deep: true },
)

/** Returns the list with `v` added or removed. The caller reassigns the model. */
const toggle = <T>(current: T[], v: T): T[] =>
  current.includes(v) ? current.filter((x) => x !== v) : [...current, v]

function reset() {
  text.value = ''
  types.value = []
  tags.value = []
  project.value = ''
  depuis.value = ''
  jusqu.value = ''
  sans.value = []
}

/* ------------------------------------------------------------- selection */

const picked = ref(new Set<string>())

function pick(id: string) {
  const s = new Set(picked.value)
  if (s.has(id)) s.delete(id)
  else s.add(id)
  picked.value = s
}

const allPicked = computed(
  () =>
    results.value.length > 0 && results.value.every((r) => picked.value.has(r.entity.id)),
)

function pickAll() {
  picked.value = allPicked.value
    ? new Set()
    : new Set(results.value.map((r) => r.entity.id))
}

// A picked note the criteria no longer return is let go: acting on what one
// cannot see is how a bulk gesture surprises.
watch(results, (r) => {
  const shown = new Set(r.map((x) => x.entity.id))
  const kept = [...picked.value].filter((id) => shown.has(id))
  if (kept.length !== picked.value.size) picked.value = new Set(kept)
})

const field =
  'rounded-md border border-forte bg-transparent px-2 py-1 text-sm outline-none focus:border-focus'
</script>

<template>
  <div class="mx-auto max-w-3xl px-8 py-6">
    <h1 class="mb-4 text-xl font-semibold">{{ t('search.search') }}</h1>

    <div class="flex items-center gap-2">
      <input
        v-model="text"
        type="search"
        :placeholder="t('search.placeholder')"
        class="min-w-0 flex-1 rounded-lg border border-forte bg-transparent px-3 py-2 outline-none placeholder:text-faible focus:border-focus"
      >
      <!-- The toggle only appears when search by meaning is usable. -->
      <div v-if="embedder" class="flex shrink-0 rounded-md border border-forte">
        <button
          type="button"
          class="rounded-l-md px-2.5 py-1 text-sm"
          :class="byDirection ? 'hover:bg-survol' : 'bg-actif'"
          @click="byDirection = false"
        >
          {{ t('search.words') }}
        </button>
        <button
          type="button"
          class="rounded-r-md px-2.5 py-1 text-sm"
          :class="byDirection ? 'bg-actif' : 'hover:bg-survol'"
          :title="t('semantic.modeHint')"
          @click="byDirection = true"
        >
          {{ t('semantic.mode') }}
        </button>
      </div>
    </div>

    <p class="mt-1 text-xs text-doux">
      <template v-if="byDirection">{{ t('semantic.modeHint') }}</template>
      <!-- v-html : message du catalogue : notre texte -->
      <span v-else v-html="t('search.grammar')" />
    </p>

    <section class="mt-4 rounded-lg border border-bordure p-3">
      <div class="mb-2 flex flex-wrap items-center gap-1">
        <span class="mr-1 text-xs text-doux">{{ t('search.type') }}</span>
        <button
          type="button"
          v-for="ty in TYPES"
          :key="ty"
          class="rounded px-2 py-0.5 text-xs"
          :class="
            types.includes(ty)
              ? 'bg-inverse text-sur-inverse'
              : 'bg-survol hover:bg-actif'
          "
          @click="types = toggle(types, ty)"
        >
          {{ t(`type.${ty}`) }}
        </button>
      </div>

      <div v-if="allTags.length" class="mb-2 flex flex-wrap items-center gap-1">
        <span class="mr-1 text-xs text-doux">{{ t('search.tag') }}</span>
        <button
          type="button"
          v-for="e in allTags.slice(0, 20)"
          :key="e.tag"
          class="rounded px-2 py-0.5 text-xs"
          :class="
            tags.includes(e.tag)
              ? 'bg-inverse text-sur-inverse'
              : 'bg-survol hover:bg-actif'
          "
          @click="tags = toggle(tags, e.tag)"
        >
          {{ e.tag }} <span class="text-faible">{{ e.nombre }}</span>
        </button>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <select v-model="project" :class="field">
          <option value="">{{ t('search.allProjects') }}</option>
          <option v-for="p in projects" :key="p.id" :value="p.id">{{ p.title }}</option>
        </select>
        <button
          type="button"
          v-for="f in ['projet', 'echeance'] as const"
          :key="f"
          class="rounded px-2 py-0.5 text-xs"
          :class="
            sans.includes(f) ? 'bg-inverse text-sur-inverse' : 'bg-survol hover:bg-actif'
          "
          @click="sans = toggle(sans, f)"
        >
          {{ t(f === 'projet' ? 'search.withoutSubject' : 'search.withoutDue') }}
        </button>
        <span class="text-xs text-doux">{{ t('search.modifiedBetween') }}</span>
        <input v-model="depuis" type="date" :class="field">
        <span class="text-xs text-doux">{{ t('search.and') }}</span>
        <input v-model="jusqu" type="date" :class="field">
        <button
          type="button"
          v-if="active"
          class="ml-auto text-xs text-doux underline-offset-2 hover:underline"
          @click="reset"
        >
          {{ t('search.clearAll') }}
        </button>
      </div>
    </section>

    <p v-if="error" class="mt-4 rounded-md bg-alerte-fond p-3 text-sm text-alerte">
      {{ error }}
    </p>

    <p v-else-if="!active" class="mt-6 text-sm text-doux">
      {{ t('search.hint') }}
    </p>

    <template v-else>
      <div class="mt-4 flex items-center gap-3 text-xs text-doux">
        <span>{{
          search ? t('search.searching') : t('search.results', { n: results.length })
        }}</span>
        <label v-if="results.length" class="ml-auto flex items-center gap-1.5">
          <input type="checkbox" :checked="allPicked" @change="pickAll">
          {{ t('search.pickAll') }}
        </label>
      </div>

      <BulkBar
        v-if="picked.size"
        class="sticky top-0 z-10 mt-2 rounded-lg border border-bordure bg-surface"
        :ids="[...picked]"
        :entities="entities"
        :bulk-set="bulkSet"
        @clear="picked = new Set()"
      />

      <ul class="mt-2 divide-y divide-douce rounded-lg border border-bordure">
        <li v-if="!results.length && !search" class="px-4 py-3 text-sm text-doux">
          {{ t('search.empty') }}
        </li>
        <li
          v-for="r in results"
          :key="r.entity.id"
          class="flex items-start"
          :class="picked.has(r.entity.id) ? 'bg-actif' : ''"
        >
          <input
            type="checkbox"
            class="mt-3.5 ml-4 shrink-0"
            :checked="picked.has(r.entity.id)"
            :aria-label="t('search.pick', { title: r.entity.title })"
            @change="pick(r.entity.id)"
          >
          <button
            type="button"
            class="block min-w-0 flex-1 px-3 py-2.5 text-left hover:bg-survol"
            @click="emit('choose', r.entity.id)"
          >
            <span class="flex items-baseline gap-2">
              <span class="min-w-0 flex-1 truncate text-sm font-medium">{{
                r.entity.title
              }}</span>
              <span class="shrink-0 text-xs text-faible">{{ r.entity.type }}</span>
            </span>
            <span class="mt-0.5 block font-mono text-xs text-faible">{{
              r.entity.id
            }}</span>
            <span v-if="r.extracted" class="mt-1 block text-xs leading-relaxed text-doux">
              <template v-for="(m, i) in cutExcerpt(r.extracted)" :key="i"
                ><mark v-if="m.trouve" class="rounded bg-lien-fond px-0.5 text-lien">{{
                  m.text
                }}</mark><span v-else>{{ m.text }}</span></template
              >
            </span>
            <span v-if="r.entity.tags.length" class="mt-1 flex flex-wrap gap-1">
              <span
                v-for="tag in r.entity.tags"
                :key="tag"
                class="rounded bg-survol px-1.5 py-0.5 text-xs text-doux"
                >{{
                  tag
                }}</span
              >
            </span>
          </button>
        </li>
      </ul>
    </template>
  </div>
</template>
