<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { folderOf, rank, rankCommands, type RunnableCommand } from '../domain/palette'
import type { Entity } from '../domain/types'
import { useT } from './i18n-context'

const t = useT()

const props = defineProps<{
  entities: Entity[]
  commands: RunnableCommand[]
  /** `>` to open on the commands, as ⇧⌘P does. */
  initial?: string
}>()
const emit = defineEmits<{ choose: [id: string]; close: [] }>()

const query = ref(props.initial ?? '')
const highlight = ref(0)
const field = ref<HTMLInputElement>()
const listing = ref<HTMLElement>()

/**
 * A leading `>` turns the palette to the commands, as in VS Code: one box to
 * learn, and a note is still three letters away.
 */
const commandMode = computed(() => query.value.startsWith('>'))

const hits = computed(() => (commandMode.value ? [] : rank(props.entities, query.value)))
const commandHits = computed(() =>
  commandMode.value ? rankCommands(props.commands, query.value.slice(1)) : [],
)
const count = computed(() =>
  commandMode.value ? commandHits.value.length : hits.value.length,
)

// A new query starts over at the top: keeping the old position would leave the
// selection on whatever happens to be third this time.
watch(query, () => (highlight.value = 0))

onMounted(() => field.value?.focus())

/** Keeps the highlighted row in view when the arrows walk past the fold. */
watch(highlight, async (i) => {
  await Promise.resolve()
  listing.value?.children[i]?.scrollIntoView({ block: 'nearest' })
})

function move(step: number) {
  const n = count.value
  if (!n) return
  highlight.value = (highlight.value + step + n) % n
}

function pick(i: number) {
  if (commandMode.value) {
    const c = commandHits.value[i]
    if (!c) return
    // Closed first: a command that opens a view or a window must not find
    // the palette still on top of it.
    emit('close')
    c.command.run()
    return
  }
  const hit = hits.value[i]
  if (!hit) return
  emit('choose', hit.entity.id)
  emit('close')
}

function onKey(e: KeyboardEvent) {
  if (e.key === 'ArrowDown') {
    e.preventDefault()
    move(1)
  } else if (e.key === 'ArrowUp') {
    e.preventDefault()
    move(-1)
  } else if (e.key === 'Enter') {
    e.preventDefault()
    pick(highlight.value)
  } else if (e.key === 'Escape') {
    e.preventDefault()
    emit('close')
  }
}
</script>

<template>
  <!-- biome-ignore lint/a11y/noStaticElementInteractions: this element *is* the
    keyboard path — arrows, Enter and Escape are handled here for the whole
    palette, whose focus sits in the field below. -->
  <div class="fixed inset-0 z-50 flex items-start justify-center" @keydown="onKey">
    <!-- The backdrop. Clicking beside the panel closes, as every palette does. -->
    <!-- biome-ignore lint/a11y/noStaticElementInteractions: closing by clicking
      beside the panel is the mouse shortcut for Escape, which the parent
      already handles. -->
    <!-- biome-ignore lint/a11y/useKeyWithClickEvents: Escape is the keyboard equivalent -->
    <div class="absolute inset-0 bg-black/30" @click="emit('close')" />

    <div
      class="relative mt-[12vh] flex max-h-[70vh] w-[min(40rem,92vw)] flex-col overflow-hidden rounded-xl border border-bordure bg-surface shadow-2xl"
    >
      <input
        ref="field"
        v-model="query"
        type="text"
        class="shrink-0 border-b border-bordure bg-transparent px-4 py-3 text-sm outline-none"
        :placeholder="t('palette.placeholder')"
      >

      <p v-if="!count" class="px-4 py-6 text-center text-sm text-doux">
        {{ t(commandMode ? 'palette.noCommand' : 'palette.nothing') }}
      </p>

      <ul
        v-else-if="commandMode"
        ref="listing"
        class="min-h-0 flex-1 overflow-y-auto py-1"
      >
        <li v-for="(h, i) in commandHits" :key="h.command.id">
          <button
            type="button"
            class="block w-full px-4 py-1.5 text-left text-sm"
            :class="i === highlight ? 'bg-actif' : 'hover:bg-survol'"
            @mousemove="highlight = i"
            @click="pick(i)"
          >
            <span
              v-for="(m, k) in h.chunks"
              :key="k"
              :class="m.trouve ? 'font-semibold text-lien' : ''"
              >{{
                m.text
              }}</span
            >
          </button>
        </li>
      </ul>

      <ul v-else ref="listing" class="min-h-0 flex-1 overflow-y-auto py-1">
        <li v-for="(h, i) in hits" :key="h.entity.id">
          <button
            type="button"
            class="flex w-full items-baseline gap-2 px-4 py-1.5 text-left"
            :class="i === highlight ? 'bg-actif' : 'hover:bg-survol'"
            @mousemove="highlight = i"
            @click="pick(i)"
          >
            <span class="w-16 shrink-0 text-xs uppercase tracking-wide text-faible">
              {{ t(`type.${h.entity.type}`) }}
            </span>

            <span class="min-w-0 flex-1 truncate text-sm">
              <template v-if="h.on === 'title'">
                <span
                  v-for="(m, k) in h.chunks"
                  :key="k"
                  :class="m.trouve ? 'font-semibold text-lien' : ''"
                  >{{
                    m.text
                  }}</span
                >
              </template>
              <template v-else>{{ h.entity.title }}</template>
            </span>

            <span class="min-w-0 shrink truncate font-mono text-xs text-faible">
              <template v-if="h.on === 'path'">
                <span
                  v-for="(m, k) in h.chunks"
                  :key="k"
                  :class="m.trouve ? 'font-semibold text-lien' : ''"
                  >{{
                    m.text
                  }}</span
                >
              </template>
              <template v-else>{{ folderOf(h.entity.id) }}</template>
            </span>
          </button>
        </li>
      </ul>

      <p class="shrink-0 border-t border-bordure px-4 py-1.5 text-xs text-faible">
        {{ t(commandMode ? 'palette.commandHint' : 'palette.hint') }}
      </p>
    </div>
  </div>
</template>
