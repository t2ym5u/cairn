<script setup lang="ts">
import type { Entity } from '../domain/types'
import { useT } from './i18n-context'

const t = useT()

defineProps<{ tabs: Entity[]; active?: string }>()
const emit = defineEmits<{ activate: [id: string]; close: [id: string] }>()
</script>

<template>
  <div
    v-if="tabs.length"
    class="flex shrink-0 items-stretch overflow-x-auto border-b border-bordure"
  >
    <div
      v-for="o in tabs"
      :key="o.id"
      class="group flex max-w-52 shrink-0 items-center gap-1 border-r border-bordure"
      :class="o.id === active ? 'bg-surface' : 'bg-survol hover:bg-survol'"
    >
      <button
        type="button"
        class="min-w-0 flex-1 truncate py-1.5 pl-3 text-left text-sm"
        :title="o.id"
        @click="emit('activate', o.id)"
      >
        {{ o.title }}
      </button>
      <button
        type="button"
        class="mr-1.5 rounded px-1 text-xs text-faible opacity-0 hover:bg-actif hover:text-texte focus:opacity-100 group-hover:opacity-100"
        :class="o.id === active ? 'opacity-100' : ''"
        :title="t('tabs.close')"
        @click.stop="emit('close', o.id)"
      >
        ✕
      </button>
    </div>
  </div>
</template>
