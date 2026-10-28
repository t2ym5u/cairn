<script setup lang="ts">
defineProps<{
  label: string
  value: number | string | null
  /** A warning tile flags an indicator to act on, not an error. */
  warning?: boolean
  unit?: string
}>()
</script>

<template>
  <div
    class="rounded-lg border px-4 py-3"
    :class="
      warning ? 'border-alerte-bordure bg-alerte-fond' : 'border-bordure bg-surface'
    "
  >
    <div class="text-xs font-medium text-doux">{{ label }}</div>
    <div class="mt-1 flex items-baseline gap-1">
      <span
        class="text-2xl font-semibold tabular-nums"
        :class="warning ? 'text-alerte' : ''"
        >{{
          value ?? '—'
        }}</span
      >
      <span v-if="unit && value !== null" class="text-xs text-doux">{{ unit }}</span>
    </div>
  </div>
</template>
