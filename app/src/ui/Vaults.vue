<script setup lang="ts">
import { computed, ref } from 'vue'
import type { Coffre } from '../domain/settings'
import { useT } from './i18n-context'

const t = useT()

const props = defineProps<{ vaults: Coffre[]; active: string }>()
const emit = defineEmits<{ open: [id: string]; add: [] }>()

const deplie = ref(false)

/* Le menu se referme en même temps qu'il agit : nommer les deux gestes évite
 * une expression à plusieurs instructions dans le gabarit. */
function ouvrir(id: string) {
  emit('open', id)
  deplie.value = false
}

function ajouter() {
  emit('add')
  deplie.value = false
}

const current = computed(() => props.vaults.find((c) => c.id === props.active))
</script>

<template>
  <div class="relative shrink-0">
    <button
      class="flex items-center gap-1.5 rounded-md border border-forte px-2 py-1 text-xs hover:bg-survol"
      :title="t('vaults.changerDeCoffre')"
      @click="deplie = !deplie"
    >
      <span class="max-w-32 truncate">{{ current?.name ?? 'Coffre' }}</span>
      <span class="text-faible">⌄</span>
    </button>

    <div
      v-if="deplie"
      class="absolute left-0 z-30 mt-1 w-72 rounded-lg border border-bordure bg-surface p-2 shadow-lg"
    >
      <button
        v-for="c in vaults"
        :key="c.id"
        class="block w-full rounded px-2 py-1.5 text-left hover:bg-survol"
        :class="c.id === active ? 'bg-survol' : ''"
        @click="ouvrir(c.id)"
      >
        <span class="block truncate text-sm">{{ c.name }}</span>
        <span class="block truncate font-mono text-xs text-faible">{{ c.path }}</span>
      </button>

      <p
        v-if="vaults.length > 1"
        class="mt-2 rounded-md bg-alerte-fond px-2 py-1.5 text-xs text-alerte"
      >
        {{ t('vaults.lesIndicateursPortentSurLe') }}
      </p>

      <button
        class="mt-2 w-full rounded-md border border-forte px-2 py-1 text-xs hover:bg-survol"
        @click="ajouter"
      >
        {{ t('vaults.ouvrirUnAutreCoffre') }}
      </button>
    </div>
  </div>
</template>
