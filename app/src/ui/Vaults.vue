<script setup lang="ts">
import { computed, ref } from 'vue'
import type { Vault } from '../domain/settings'
import { useDismiss } from './dismiss'
import { useT } from './i18n-context'

const t = useT()

const props = defineProps<{ vaults: Vault[]; active: string }>()
const emit = defineEmits<{ open: [id: string]; add: [] }>()

const deplie = ref(false)
const host = ref<HTMLElement>()
useDismiss(host, deplie, () => (deplie.value = false))

/* The menu closes at the same time as it acts: naming both gestures avoids
 * a multi-statement expression in the template. */
function choose(id: string) {
  emit('open', id)
  deplie.value = false
}

function add() {
  emit('add')
  deplie.value = false
}

const current = computed(() => props.vaults.find((c) => c.id === props.active))
</script>

<template>
  <div ref="host" class="relative shrink-0">
    <button
      type="button"
      class="flex items-center gap-1.5 rounded-md border border-forte px-2 py-1 text-xs hover:bg-survol"
      :title="t('vaults.switch')"
      @click="deplie = !deplie"
    >
      <span class="max-w-32 truncate">{{ current?.name ?? t('vaults.untitled') }}</span>
      <span class="text-faible">⌄</span>
    </button>

    <div
      v-if="deplie"
      class="absolute left-0 z-30 mt-1 w-72 rounded-lg border border-bordure bg-surface p-2 shadow-lg"
    >
      <button
        type="button"
        v-for="c in vaults"
        :key="c.id"
        class="block w-full rounded px-2 py-1.5 text-left hover:bg-survol"
        :class="c.id === active ? 'bg-survol' : ''"
        @click="choose(c.id)"
      >
        <span class="block truncate text-sm">{{ c.name }}</span>
        <span class="block truncate font-mono text-xs text-faible">{{ c.path }}</span>
      </button>

      <p
        v-if="vaults.length > 1"
        class="mt-2 rounded-md bg-alerte-fond px-2 py-1.5 text-xs text-alerte"
      >
        {{ t('vaults.scopeNote') }}
      </p>

      <button
        type="button"
        class="mt-2 w-full rounded-md border border-forte px-2 py-1 text-xs hover:bg-survol"
        @click="add"
      >
        {{ t('vaults.openAnother') }}
      </button>
    </div>
  </div>
</template>
