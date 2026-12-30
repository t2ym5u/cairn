<script setup lang="ts">
/**
 * The right-hand panel: what surrounds the open note.
 *
 * Three things that already existed and sat in the wrong place. The outline
 * was computed for folding and never shown. The backlinks were rendered
 * after the body, where nobody scrolls on a long note. And the semantic
 * search answered only the Search view — « five notes close to this one » is
 * the one thing in the product that finds what one was not looking for.
 *
 * Not a registry slot: it has three claimants and all three are the core's.
 */
import { computed, ref, watch } from 'vue'
import { messageOf } from '../domain/errors'
import { outlineOf, type OutlineEntry } from '../domain/outline'
import type { Entity } from '../domain/types'
import type { IndexPort, SearchHit } from '../ports'
import { useT } from './i18n-context'
import { useSettings } from './settings-context'

const props = defineProps<{ entity: Entity; index: IndexPort }>()
const emit = defineEmits<{
  choose: [id: string]
  heading: [entry: OutlineEntry]
  fold: []
}>()

const t = useT()
const settings = useSettings()

const outline = computed(() => outlineOf(props.entity.content))
/** Indented from the shallowest level present: a note opening on `##` is not pushed right. */
const top = computed(() => Math.min(...outline.value.map((e) => e.level)))

const backlinks = ref<Entity[]>([])
const backlinkError = ref<string>()
/** `null`: this note has no vector yet — not the same as having no neighbour. */
const related = ref<SearchHit[] | null>([])
const relatedError = ref<string>()

watch(
  () => [props.entity.id, settings.value.rechercheSemantique] as const,
  async ([id, semantic]) => {
    try {
      backlinks.value = await props.index.backlinks(id)
      backlinkError.value = undefined
    } catch (e) {
      backlinks.value = []
      backlinkError.value = messageOf(e, t)
    }
    if (!semantic) return
    try {
      related.value = await props.index.proches(id, 5)
      relatedError.value = undefined
    } catch (e) {
      related.value = []
      relatedError.value = messageOf(e, t)
    }
  },
  { immediate: true },
)

const sectionTitle = 'mb-1.5 text-xs font-semibold uppercase tracking-wide text-doux'
const item =
  'block w-full truncate rounded px-1.5 py-0.5 text-left text-sm hover:bg-survol'
</script>

<template>
  <aside
    class="flex w-64 shrink-0 flex-col gap-5 overflow-y-auto border-l border-bordure px-3 py-4"
    :aria-label="t('panel.label')"
  >
    <div class="-mb-3 flex justify-end">
      <button
        type="button"
        class="rounded px-1.5 py-0.5 text-sm text-faible hover:bg-survol hover:text-texte"
        :title="t('panel.hide')"
        @click="emit('fold')"
      >
        ▸
      </button>
    </div>

    <section>
      <h2 :class="sectionTitle">{{ t('panel.outline') }}</h2>
      <p v-if="!outline.length" class="px-1.5 text-sm text-faible">
        {{ t('panel.noHeadings') }}
      </p>
      <ul v-else>
        <li v-for="e in outline" :key="e.id">
          <button
            type="button"
            :class="item"
            :style="{ paddingLeft: `${0.375 + (e.level - top) * 0.75}rem` }"
            :title="e.text"
            @click="emit('heading', e)"
          >
            {{ e.text }}
          </button>
        </li>
      </ul>
    </section>

    <section>
      <h2 :class="sectionTitle">{{ t('noteView.backlinks') }}</h2>
      <p v-if="backlinkError" class="px-1.5 text-sm text-alerte">{{ backlinkError }}</p>
      <p v-else-if="!backlinks.length" class="px-1.5 text-sm text-faible">
        {{ t('noteView.noBacklinks') }}
      </p>
      <ul v-else>
        <li v-for="r in backlinks" :key="r.id">
          <button
            type="button"
            :class="`${item} text-lien`"
            @click="emit('choose', r.id)"
          >
            {{ r.title }}
          </button>
        </li>
      </ul>
    </section>

    <section v-if="settings.rechercheSemantique">
      <h2 :class="sectionTitle">{{ t('panel.related') }}</h2>
      <p v-if="relatedError" class="px-1.5 text-sm text-alerte">{{ relatedError }}</p>
      <p v-else-if="related === null" class="px-1.5 text-sm text-faible">
        {{ t('panel.noVector') }}
      </p>
      <p v-else-if="!related.length" class="px-1.5 text-sm text-faible">
        {{ t('panel.nothingClose') }}
      </p>
      <ul v-else>
        <li v-for="h in related" :key="h.entity.id">
          <button
            type="button"
            :class="`${item} flex items-baseline gap-2`"
            @click="emit('choose', h.entity.id)"
          >
            <span class="min-w-0 flex-1 truncate">{{ h.entity.title }}</span>
            <span class="shrink-0 text-xs tabular-nums text-faible">{{
              Math.round(h.score * 100)
            }}</span>
          </button>
        </li>
      </ul>
    </section>
  </aside>
</template>
