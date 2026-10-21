<script setup lang="ts">
defineProps<{
  libelle: string
  valeur: number | string | null
  /** Une tuile d'alerte signale un indicateur à traiter, pas une erreur. */
  alerte?: boolean
  unite?: string
}>()
</script>

<template>
  <div
    class="rounded-lg border px-4 py-3"
    :class="
 alerte
 ? 'border-alerte-bordure bg-alerte-fond'
        : 'border-bordure bg-surface'
    "
  >
    <div class="text-xs font-medium text-doux">{{ libelle }}</div>
    <div class="mt-1 flex items-baseline gap-1">
      <span
        class="text-2xl font-semibold tabular-nums"
        :class="alerte ? 'text-alerte' : ''"
      >{{ valeur ?? '—' }}</span>
      <span v-if="unite && valeur !== null" class="text-xs text-doux">{{ unite }}</span>
    </div>
  </div>
</template>
