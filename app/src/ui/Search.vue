<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { tagInventory } from '../domain/fields'
import { TYPES, type Entity, type EntityType } from '../domain/types'
import { cutExcerpt } from '../domain/search'
import type { Criterion, EmbedderPort, IndexPort, SearchHit } from '../ports'
import { useT } from './i18n-context'
import { messageOf } from '../domain/errors'

const t = useT()

const props = defineProps<{
  index: IndexPort
  entities: Entity[]
  context?: string
  /** Absent when semantic search is switched off. */
  embedder?: EmbedderPort
}>()
const emit = defineEmits<{ choose: [id: string] }>()

const text = ref('')
const types = ref<EntityType[]>([])
const tags = ref<string[]>([])
const project = ref('')
const depuis = ref('')
const jusqu = ref('')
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
  // `__sans` has no SQL translation: that filtering already happened upstream.
  context: props.context && props.context !== '__sans' ? props.context : undefined,
  depuis: depuis.value ? { field: 'modifie', value: depuis.value } : undefined,
  jusqu: jusqu.value ? { field: 'modifie', value: jusqu.value } : undefined,
  limite: 200,
}))

const active = computed(() => {
  const c = criterion.value
  return !!(c.text || c.types || c.tags || c.project || c.depuis || c.jusqu)
})

let token = 0

// The mode and the criterion trigger the same search: switching mode does
// not change what is being looked for, only how.
watch(
  [criterion, byDirection],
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
}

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
      <p class="mt-4 text-xs text-doux">
        {{
          search
            ? 'Recherche…'
            : `${results.length} résultat${results.length > 1 ? 's' : ''}`
        }}
      </p>

      <ul class="mt-2 divide-y divide-douce rounded-lg border border-bordure">
        <li v-if="!results.length && !search" class="px-4 py-3 text-sm text-doux">
          {{ t('search.empty') }}
        </li>
        <li v-for="r in results" :key="r.entity.id">
          <button
            type="button"
            class="block w-full px-4 py-2.5 text-left hover:bg-survol"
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
