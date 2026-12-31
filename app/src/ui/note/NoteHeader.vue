<script setup lang="ts">
import { computed, ref } from 'vue'
import type { Entity } from '../../domain/types'
import { bookmarkTarget, openableBookmarks } from '../../domain/bookmarks'
import type { Platform } from '../../ports'
import { useT } from '../i18n-context'
import { MODES, type Mode } from './modes'

/**
 * The top of a note: what it is, where it lives, its way out (bookmarks), the
 * save state, the note's menu and the mode switch.
 */
const props = defineProps<{
  entity: Entity
  platform: Platform
  saved: boolean
}>()
const emit = defineEmits<{
  rename: []
  exporter: []
  remove: []
}>()
const mode = defineModel<Mode>('mode', { required: true })

const t = useT()
const menu = ref(false)

/** Under the title, in every mode: a note's way out is not a property to go and find. */
const bookmarks = computed(() => openableBookmarks(props.entity.bookmarks))

function openBookmark(raw: string) {
  const target = bookmarkTarget(raw)
  if (!target) return
  // Returned: a refused scheme or a missing file must reach the error banner.
  return target.kind === 'url'
    ? props.platform.shell.ouvrirUrl(target.url)
    : props.platform.shell.ouvrirChemin(target.path)
}

/*
 * Menu gestures: named functions, not expressions in the template. A
 * multi-statement expression does not survive formatting there, and the name
 * says what the button does better than its mechanics do.
 */
function pick(gesture: 'rename' | 'exporter' | 'remove') {
  menu.value = false
  if (gesture === 'rename') emit('rename')
  else if (gesture === 'exporter') emit('exporter')
  else emit('remove')
}

function revealInFinder() {
  menu.value = false
  // Returned, not voided: a failure must reach the error banner.
  return props.platform.shell.reveal(props.entity.id)
}
</script>

<template>
  <header class="mb-5">
    <div class="flex items-start justify-between gap-4">
      <div class="min-w-0">
        <span class="text-xs font-medium uppercase tracking-wide text-faible">
          {{ entity.type }}
        </span>
        <h1 class="mt-0.5 truncate text-2xl font-semibold">{{ entity.title }}</h1>
        <button
          type="button"
          class="mt-1 font-mono text-xs text-faible underline-offset-2 hover:underline"
          :title="t('noteView.openInDefaultApp')"
          @click="platform.shell.ouvrirChemin(entity.id)"
        >
          {{ entity.id }}
        </button>
        <nav v-if="bookmarks.length" class="mt-2 flex flex-wrap gap-1.5">
          <button
            v-for="[ label, target ] in bookmarks"
            :key="label"
            type="button"
            class="rounded-full border border-bordure px-2.5 py-0.5 text-xs text-doux hover:border-forte hover:bg-survol hover:text-texte"
            :title="target"
            @click="openBookmark(target)"
          >
            ↗ {{ label }}
          </button>
        </nav>
      </div>

      <div class="flex shrink-0 items-center gap-2">
        <span class="text-xs" :class="saved ? 'text-faible' : 'text-alerte'">{{
          t(saved ? 'noteView.saved' : 'noteView.unsaved')
        }}</span>
        <div class="relative">
          <button
            type="button"
            class="rounded px-2 py-1 text-sm text-doux hover:bg-survol hover:text-texte"
            :title="t('noteView.noteActions')"
            @click="menu = !menu"
          >
            ⋯
          </button>
          <div
            v-if="menu"
            class="absolute right-0 z-20 mt-1 w-56 rounded-lg border border-bordure bg-surface py-1 shadow-lg"
          >
            <button
              type="button"
              class="block w-full px-3 py-1.5 text-left text-sm hover:bg-survol"
              @click="pick('rename')"
            >
              {{ t('noteView.renameOrMoveMenu') }}
            </button>
            <button
              type="button"
              class="block w-full px-3 py-1.5 text-left text-sm hover:bg-survol"
              @click="pick('exporter')"
            >
              {{ t('export.export') }}
            </button>
            <button
              type="button"
              class="block w-full px-3 py-1.5 text-left text-sm hover:bg-survol"
              @click="revealInFinder"
            >
              {{ t('noteView.revealInFinder') }}
            </button>
            <button
              type="button"
              class="block w-full px-3 py-1.5 text-left text-sm text-erreur hover:bg-erreur-fond"
              @click="pick('remove')"
            >
              {{ t('noteView.deleteMenu') }}
            </button>
          </div>
        </div>

        <div class="flex rounded-md border border-forte">
          <button
            type="button"
            v-for="m in MODES"
            :key="m.key"
            class="px-2.5 py-1 text-sm first:rounded-l-md last:rounded-r-md"
            :class="mode === m.key ? 'bg-actif' : 'hover:bg-survol'"
            @click="mode = m.key"
          >
            {{ t(m.label) }}
          </button>
        </div>
      </div>
    </div>
  </header>
</template>
