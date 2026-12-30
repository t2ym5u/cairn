<script setup lang="ts">
/**
 * One setting a feature declared in its manifest (ADR-0017).
 *
 * The settings page used to hold a `v-if="f.id === …"` block per feature,
 * written by hand; it now draws what the manifest declares, and a new feature
 * brings its settings without the page changing.
 */
import type { SettingField, SettingOption, SettingsContext } from '../features'
import type { Settings } from '../domain/settings'
import { useT } from './i18n-context'

const t = useT()

const props = defineProps<{ field: SettingField; context: SettingsContext }>()
const emit = defineEmits<{ update: [patch: Partial<Settings>] }>()

const value = (key: keyof Settings) => props.context.settings[key] as unknown
const set = (key: keyof Settings, v: unknown) =>
  emit('update', { [key]: v } as Partial<Settings>)

const optionText = (o: SettingOption) => (o.label ? t(o.label) : o.text)

/** A select hands back a string; a number-valued option must come back a number. */
const read = (options: SettingOption[], raw: string) =>
  options.find((o) => String(o.value) === raw)?.value ?? raw

const id = (key: string) => `setting-${key}`

const box =
  'rounded-md border border-forte bg-transparent px-2 py-1 text-sm outline-none focus:border-focus'
</script>

<template>
  <!-- v-html : a catalogue message — our text, never an entry. Same below. -->
  <p
    v-if="field.kind === 'note' && field.html"
    class="mt-2 text-xs text-doux"
    v-html="t(field.text)"
  />
  <p v-else-if="field.kind === 'note'" class="mt-2 text-xs text-doux">
    {{ t(field.text) }}
  </p>

  <component
    :is="field.component"
    v-else-if="field.kind === 'custom'"
    v-bind="field.props?.(context) ?? {}"
    @update="(patch: Partial<Settings>) => emit('update', patch)"
  />

  <label
    v-else-if="field.kind === 'toggle'"
    class="mt-3 flex cursor-pointer items-start justify-between gap-4"
  >
    <span class="min-w-0">
      <span class="block text-sm">{{ t(field.label) }}</span>
      <!-- v-html : a catalogue message -->
      <span
        v-if="field.hint && field.hintHtml"
        class="block text-xs text-doux"
        v-html="t(field.hint)"
      />
      <span v-else-if="field.hint" class="block text-xs text-doux">{{
        t(field.hint)
      }}</span>
    </span>
    <input
      type="checkbox"
      class="mt-1 shrink-0"
      :checked="value(field.key) !== false"
      @change="set(field.key, ($event.target as HTMLInputElement).checked)"
    >
  </label>

  <div v-else-if="field.kind === 'text' && field.wide" class="mt-3">
    <label :for="id(field.key)" class="mb-1 block text-sm">{{ t(field.label) }}</label>
    <input
      :id="id(field.key)"
      type="text"
      :class="`${box} w-full font-mono text-xs`"
      :value="value(field.key)"
      :placeholder="field.placeholder ? t(field.placeholder) : undefined"
      @change="set(field.key, ($event.target as HTMLInputElement).value)"
    >
    <!-- v-html : a catalogue message -->
    <p
      v-if="field.hint && field.hintHtml"
      class="mt-1 text-xs text-doux"
      v-html="t(field.hint)"
    />
    <p v-else-if="field.hint" class="mt-1 text-xs text-doux">{{ t(field.hint) }}</p>
  </div>

  <div v-else class="mt-3 flex items-center justify-between gap-4">
    <div class="min-w-0">
      <label :for="id(field.key)" class="text-sm">{{ t(field.label) }}</label>
      <!-- v-html : a catalogue message -->
      <p
        v-if="field.hint && field.hintHtml"
        class="text-xs text-doux"
        v-html="t(field.hint)"
      />
      <p v-else-if="field.hint" class="text-xs text-doux">{{ t(field.hint) }}</p>
    </div>

    <input
      v-if="field.kind === 'text'"
      :id="id(field.key)"
      type="text"
      :class="`${box} w-56 shrink-0 font-mono text-xs`"
      :value="value(field.key)"
      :placeholder="field.placeholder ? t(field.placeholder) : undefined"
      @change="set(field.key, ($event.target as HTMLInputElement).value)"
    >

    <select
      v-else-if="field.kind === 'choice'"
      :id="id(field.key)"
      :class="`${box} shrink-0`"
      :value="value(field.key)"
      @change="
        set(field.key, read(field.options, ($event.target as HTMLSelectElement).value))
      "
    >
      <option v-for="o in field.options" :key="o.value" :value="o.value">
        {{ optionText(o) }}
      </option>
    </select>

    <div v-else-if="field.kind === 'number'" class="flex shrink-0 items-center gap-2">
      <input
        :id="id(field.key)"
        type="number"
        :min="field.min"
        :max="field.max"
        :class="`${box} w-20`"
        :value="value(field.key)"
        @change="set(field.key, Number(($event.target as HTMLInputElement).value))"
      >
      <span v-if="field.suffix" class="text-sm text-doux">{{ t(field.suffix) }}</span>
      <select
        v-if="field.unit"
        :class="box"
        :value="value(field.unit.key)"
        :title="t(field.unit.title)"
        @change="
          set(
            field.unit.key,
            read(field.unit.options, ($event.target as HTMLSelectElement).value),
          )
        "
      >
        <option v-for="o in field.unit.options" :key="o.value" :value="o.value">
          {{ optionText(o) }}
        </option>
      </select>
    </div>
  </div>
</template>
