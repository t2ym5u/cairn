<script setup lang="ts">
/**
 * Vault-wide values handed to the code cells, as `vars`.
 *
 * A name that is not a valid identifier is dropped on load, so it is also
 * refused here: a variable one cannot name in the code is a trap.
 */
import type { Settings } from '../../api'
import { useT } from '../../ui-api'

const t = useT()

const props = defineProps<{ settings: Settings }>()
const emit = defineEmits<{ update: [patch: Partial<Settings>] }>()

const VALID_NAME = /^[A-Za-z_$][\w$]*$/

const write = (v: Record<string, string>) => emit('update', { variables: v })

function add() {
  let name = 'nouvelle'
  let n = 2
  while (name in props.settings.variables) name = `nouvelle${n++}`
  write({ ...props.settings.variables, [name]: '' })
}

const change = (name: string, value: string) =>
  write({ ...props.settings.variables, [name]: value })

function rename(depuis: string, vers: string) {
  const cleaned = vers.trim()
  if (!VALID_NAME.test(cleaned) || cleaned === depuis) return
  const v: Record<string, string> = {}
  // Rebuilt in order: renaming must not move the row.
  for (const [k, val] of Object.entries(props.settings.variables)) {
    v[k === depuis ? cleaned : k] = val
  }
  write(v)
}

function remove(name: string) {
  const { [name]: _retire, ...remainder } = props.settings.variables
  write(remainder)
}

const box =
  'rounded-md border border-forte bg-transparent px-2 py-1 text-sm outline-none focus:border-focus'
</script>

<template>
  <div class="mt-3">
    <label for="settings-variables" class="block text-sm">{{
      t('settings.variables')
    }}</label>
    <p class="mb-2 text-xs text-doux">{{ t('settings.variablesHint') }}</p>

    <div v-for="(v, name) in settings.variables" :key="name" class="mb-1 flex gap-2">
      <input
        id="settings-variables"
        type="text"
        :value="name"
        :class="`${box} w-40 font-mono text-xs`"
        @change="rename(String(name), ($event.target as HTMLInputElement).value)"
      >
      <input
        type="text"
        :value="v"
        :class="`${box} min-w-0 flex-1 font-mono text-xs`"
        @change="change(String(name), ($event.target as HTMLInputElement).value)"
      >
      <button
        type="button"
        class="rounded px-1.5 py-1 text-xs text-erreur hover:bg-erreur-fond"
        :title="t('settings.remove')"
        @click="remove(String(name))"
      >
        ✕
      </button>
    </div>

    <button
      type="button"
      class="rounded-md border border-forte px-2.5 py-1 text-sm hover:bg-survol"
      @click="add"
    >
      {{ t('settings.addVariable') }}
    </button>
  </div>
</template>
