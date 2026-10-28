<script setup lang="ts">
import { computed } from 'vue'
import { areaInventory } from '../domain/fields'
import type { Entity } from '../domain/types'
import { useT } from './i18n-context'

const t = useT()

const props = defineProps<{ entities: Entity[]; active: string }>()
const emit = defineEmits<{ change: [context: string] }>()

const domaines = computed(() => areaInventory(props.entities))

const noArea = computed(() => props.entities.filter((e) => !e.area).length)
</script>

<template>
  <select
    v-if="domaines.length"
    class="shrink-0 rounded-md border border-forte bg-transparent px-2 py-1 text-xs outline-none focus:border-focus"
    :value="active"
    :title="t('areaFilter.filter')"
    @change="emit('change', ($event.target as HTMLSelectElement).value)"
  >
    <option value="">{{ t('areaFilter.all', { n: entities.length }) }}</option>
    <option v-for="d in domaines" :key="d.area" :value="d.area">
      {{ d.area }} ({{ d.nombre }})
    </option>
    <option v-if="noArea" value="__sans">
      {{ t('areaFilter.none', { n: noArea }) }}
    </option>
  </select>
</template>
