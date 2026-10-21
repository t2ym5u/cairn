<script setup lang="ts">
import { computed } from 'vue'
import { inventaireDomaines } from '../domain/fields'
import type { Entity } from '../domain/types'
import { useT } from './i18n-context'

const t = useT()

const props = defineProps<{ entities: Entity[]; active: string }>()
const emit = defineEmits<{ change: [context: string] }>()

const domaines = computed(() => inventaireDomaines(props.entities))

const sansDomaine = computed(() => props.entities.filter((e) => !e.area).length)
</script>

<template>
  <select
    v-if="domaines.length"
    class="shrink-0 rounded-md border border-forte bg-transparent px-2 py-1 text-xs outline-none focus:border-focus"
    :value="active"
    :title="t('areaFilter.filtrerSurUnDomaineDe')"
    @change="emit('change', ($event.target as HTMLSelectElement).value)"
  >
    <option value="">Tous domaines ({{ entities.length }})</option>
    <option v-for="d in domaines" :key="d.area" :value="d.area">
      {{ d.area }} ({{ d.nombre }})
    </option>
    <option v-if="sansDomaine" value="__sans">Sans domaine ({{ sansDomaine }})</option>
  </select>
</template>
