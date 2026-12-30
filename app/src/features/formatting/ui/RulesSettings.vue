<script setup lang="ts">
/** The formatting rules, one box each: a map of switches, not one setting. */
import type { Settings } from '../../api'
import { useT } from '../../ui-api'
import { DEFAULT_RULES, type FormatRules } from '../domain/format'

const t = useT()

const props = defineProps<{ settings: Settings }>()
const emit = defineEmits<{ update: [patch: Partial<Settings>] }>()

const RULES = Object.keys(DEFAULT_RULES) as (keyof FormatRules)[]

const setRule = (rule: keyof FormatRules, on: boolean) =>
  emit('update', { formatRules: { ...props.settings.formatRules, [rule]: on } })
</script>

<template>
  <div class="mt-3">
    <p class="mb-2 text-xs text-doux">{{ t('formatting.formatOnSaveHint') }}</p>
    <label
      v-for="r in RULES"
      :key="r"
      class="mb-1 flex cursor-pointer items-center justify-between gap-4 text-sm"
    >
      <span class="min-w-0">{{ t(`formatting.${r}`) }}</span>
      <input
        type="checkbox"
        class="shrink-0"
        :checked="settings.formatRules[r]"
        @change="setRule(r, ($event.target as HTMLInputElement).checked)"
      >
    </label>
  </div>
</template>
