<script setup lang="ts">
import {
  DEFAULTS,
  EDITORS,
  TOKENS,
  LANGUAGES,
  EDITOR_LABEL,
  TOKEN_LABEL,
  NOTE_MODES,
  ENGINES,
  THEMES,
  CUSTOM,
  POLICES,
  type Calendar,
  type Token,
  type Settings,
  type FontRole,
  type LimitMode,
} from '../domain/settings'
import type { CadenceUnit } from '../features/review/domain/review'
import type { Callout } from '../domain/callouts'
import type { FormatRules } from '../features/formatting/domain/format'
import { UI_LANGUAGES, type UiLanguage } from '../domain/i18n'
import type { EmbedderPort, IndexPort, JournalPort } from '../ports'
import type { Entity } from '../domain/types'
import Embeddings from '../features/semantic/ui/Embeddings.vue'
import Journal from '../features/journal/ui/Journal.vue'
import { useT } from './i18n-context'
import { ref } from 'vue'
import { FEATURES } from '../features'

const t = useT()

/**
 * Which features are unfolded.
 *
 * Folded by default: the panel lists nine features, and showing every one's
 * settings at once turned it into the catch-all it is meant to replace.
 * Nothing is persisted — a fold is a reading posture, not a preference.
 */
const deplie = ref(new Set<string>())

/* ------------------------------------------------------------- formatage */

const FORMAT_RULES = Object.keys(DEFAULTS.formatRules) as (keyof FormatRules)[]

const updateFormatRule = (rule: keyof FormatRules, actif: boolean) =>
  emit('update', {
    formatRules: { ...props.settings.formatRules, [rule]: actif },
  })

/* -------------------------------------------------------------- callouts */

/** `<input type="color">` only understands `#rrggbb`; a token is not one. */
const readableColour = (c: string) => (/^#[0-9a-f]{6}$/i.test(c) ? c : '#888888')

const writeCallouts = (v: Callout[]) => emit('update', { callouts: v })

const addCallout = () =>
  writeCallouts([...props.settings.callouts, { type: '', couleur: '#888888', icone: '' }])

const updateCallout = (i: number, patch: Partial<Callout>) =>
  writeCallouts(props.settings.callouts.map((e, k) => (k === i ? { ...e, ...patch } : e)))

const removeCallout = (i: number) =>
  writeCallouts(props.settings.callouts.filter((_, k) => k !== i))

/* ------------------------------------------------------------- variables */

/**
 * Vault-wide values handed to the code cells.
 *
 * A name that is not a valid identifier is dropped on load, so it is also
 * refused here: a variable one cannot name in the code is a trap.
 */
const VALID_NAME = /^[A-Za-z_$][\w$]*$/

function writeVariables(v: Record<string, string>) {
  emit('update', { variables: v })
}

function addVariable() {
  let name = 'nouvelle'
  let n = 2
  while (name in props.settings.variables) name = `nouvelle${n++}`
  writeVariables({ ...props.settings.variables, [name]: '' })
}

const updateVariable = (name: string, value: string) =>
  writeVariables({ ...props.settings.variables, [name]: value })

function renameVariable(depuis: string, vers: string) {
  const cleaned = vers.trim()
  if (!VALID_NAME.test(cleaned) || cleaned === depuis) return
  const v: Record<string, string> = {}
  // Rebuilt in order: renaming must not move the row.
  for (const [k, val] of Object.entries(props.settings.variables)) {
    v[k === depuis ? cleaned : k] = val
  }
  writeVariables(v)
}

function removeVariable(name: string) {
  const { [name]: _retire, ...remainder } = props.settings.variables
  writeVariables(remainder)
}

function toggle(id: string) {
  const s = new Set(deplie.value)
  if (s.has(id)) s.delete(id)
  else s.add(id)
  deplie.value = s
}

/**
 * Language names are written in their own language, never translated: someone
 * who has landed in the wrong language must still recognise their own.
 */
const UI_LANGUAGE_LABEL: Record<UiLanguage, string> = {
  system: 'Système / System',
  fr: 'Français',
  en: 'English',
}

const props = defineProps<{
  settings: Settings
  journal: JournalPort
  /** For the semantic indexing, which is driven from here. */
  entities: Entity[]
  index: IndexPort
  embedder: EmbedderPort
}>()
const emit = defineEmits<{
  update: [patch: Partial<Settings>]
  reset: []
  cancel: [resolve: (reason: string | null) => void]
}>()

const THEME_LABEL: Record<(typeof THEMES)[number], string> = {
  system: 'theme.system',
  clair: 'theme.light',
  sombre: 'theme.dark',
  custom: 'theme.custom',
}
/** Transcription languages, translated like any other displayed label. */
const languageLabel = (l: (typeof LANGUAGES)[number]): string =>
  t(`settings.language.${l}`)
const ENGINE_LABEL: Record<(typeof ENGINES)[number], string> = {
  ollama: 'Ollama (local)',
  claude: 'Claude (API)',
}

const set = (key: keyof Settings, value: unknown) =>
  emit('update', { [key]: value } as Partial<Settings>)

/* --------------------------------------------------------------- polices */

const ROLES: { key: FontRole; label: string; aide: string }[] = [
  { key: 'interface', label: 'settings.interface', aide: 'settings.interfaceFontHint' },
  { key: 'notes', label: 'settings.notes', aide: 'settings.notesFontHint' },
  { key: 'code', label: 'settings.code', aide: 'settings.codeFontHint' },
]

const setFont = (role: FontRole, key: string) =>
  emit('update', { polices: { ...props.settings.polices, [role]: key } })

const setCustomFont = (role: FontRole, name: string) =>
  emit('update', { policesPerso: { ...props.settings.policesPerso, [role]: name } })

/* ------------------------------------------------------------- apparence */

function tokenColour(token: Token): string {
  const chosen = props.settings.palette[token]
  if (chosen) return chosen
  const computed = getComputedStyle(document.documentElement)
    .getPropertyValue(`--th-${token}`)
    .trim()
  return /^#[0-9a-f]{6}$/i.test(computed) ? computed : '#808080'
}

const setToken = (token: Token, value: string) =>
  emit('update', { palette: { ...props.settings.palette, [token]: value } })

const removeToken = (token: Token) => {
  const { [token]: _retire, ...remainder } = props.settings.palette
  emit('update', { palette: remainder })
}

/* ----------------------------------------------------------- calendriers */

/** An ICS subscription is republished every few minutes at best. */
const INTERVALS = [
  { minutes: 0, label: 'settings.never' },
  { minutes: 5, label: 'settings.every5min' },
  { minutes: 15, label: 'settings.everyQuarterHour' },
  { minutes: 60, label: 'settings.everyHour' },
  { minutes: 480, label: 'settings.twiceADay' },
]

let counter = 0
const freeId = () => `cal-${Date.now().toString(36)}-${counter++}`

const addCalendar = () =>
  emit('update', {
    calendriers: [
      ...props.settings.calendriers,
      { id: freeId(), name: 'Nouveau calendrier', url: '', active: true },
    ],
  })

const updateCalendar = (id: string, patch: Partial<Calendar>) =>
  emit('update', {
    calendriers: props.settings.calendriers.map((c) =>
      c.id === id ? { ...c, ...patch } : c,
    ),
  })

const removeCalendar = (id: string) =>
  emit('update', { calendriers: props.settings.calendriers.filter((c) => c.id !== id) })

const field =
  'rounded-md border border-forte bg-transparent px-2 py-1 text-sm outline-none focus:border-focus'
</script>

<template>
  <!--
    A page, not a popover: the settings read and scroll like a note. A modal
    window forces everything to be closed to check what a setting did, and
    makes it impossible to keep the panel open alongside.
  -->
  <div class="mx-auto max-w-3xl px-8 py-6">
    <div>
      <header class="mb-4">
        <h1 class="text-xl font-semibold">{{ t('settings.settings') }}</h1>
      </header>

      <!-- ====================================================== apparence -->
      <section class="mb-5 rounded-lg border border-bordure p-4">
        <h3 class="mb-3 text-xs font-semibold uppercase tracking-wide text-doux">
          {{ t('settings.appearance') }}
        </h3>

        <div class="mb-3 flex items-center justify-between gap-4">
          <span class="text-sm">{{ t('settings.theme') }}</span>
          <div class="flex rounded-md border border-forte">
            <button
              type="button"
              v-for="th in THEMES"
              :key="th"
              class="px-3 py-1 text-sm first:rounded-l-md last:rounded-r-md"
              :class="settings.theme === th ? 'bg-actif' : 'hover:bg-survol'"
              @click="set('theme', th)"
            >
              {{ t(THEME_LABEL[th]) }}
            </button>
          </div>
        </div>

        <div
          v-if="settings.theme === 'custom'"
          class="mb-3 rounded-lg border border-bordure p-3"
        >
          <div class="mb-2 flex items-center justify-between gap-4">
            <span class="text-sm">{{ t('settings.startingPalette') }}</span>
            <div class="flex rounded-md border border-forte">
              <button
                type="button"
                v-for="b in ['clair', 'sombre'] as const"
                :key="b"
                class="px-3 py-1 text-sm first:rounded-l-md last:rounded-r-md"
                :class="settings.baseCustom === b ? 'bg-actif' : 'hover:bg-survol'"
                @click="set('baseCustom', b)"
              >
                {{ t(b === 'clair' ? 'settings.paletteLight' : 'settings.paletteDark') }}
              </button>
            </div>
          </div>
          <p class="mb-2 text-xs text-doux">
            {{ t('settings.paletteBaseHint') }}
          </p>

          <div
            v-for="j in TOKENS"
            :key="j"
            class="flex items-center justify-between gap-3 py-0.5"
          >
            <span class="text-sm">{{ t(TOKEN_LABEL[j]) }}</span>
            <div class="flex items-center gap-2">
              <input
                type="color"
                :value="tokenColour(j)"
                class="h-7 w-10 cursor-pointer rounded border border-forte bg-transparent"
                @input="setToken(j, ($event.target as HTMLInputElement).value)"
              >
              <button
                type="button"
                class="w-12 text-right text-xs text-doux underline-offset-2 hover:underline disabled:opacity-0"
                :disabled="!settings.palette[j]"
                @click="removeToken(j)"
              >
                {{ t('settings.default') }}
              </button>
            </div>
          </div>
        </div>

        <div class="mb-3 flex items-center justify-between gap-4">
          <div>
            <label for="settings-accentColour" class="text-sm">{{
              t('settings.accentColour')
            }}</label>
            <p class="text-xs text-doux">{{ t('settings.accentHint') }}</p>
          </div>
          <div class="flex items-center gap-2">
            <input
              id="settings-accentColour"
              type="color"
              :value="settings.accent"
              class="h-8 w-12 cursor-pointer rounded border border-forte bg-transparent"
              @input="set('accent', ($event.target as HTMLInputElement).value)"
            >
            <button
              type="button"
              class="text-xs text-doux underline-offset-2 hover:underline"
              @click="set('accent', DEFAULTS.accent)"
            >
              {{ t('settings.default') }}
            </button>
          </div>
        </div>

        <div class="mb-3 rounded-lg border border-bordure p-3">
          <p class="mb-2 text-sm font-medium">{{ t('settings.callouts') }}</p>
          <p class="mb-2 text-xs text-doux">{{ t('settings.calloutsHint') }}</p>

          <div
            v-for="(e, i) in settings.callouts"
            :key="i"
            class="mb-1 flex items-center gap-2"
          >
            <input
              type="text"
              :value="e.type"
              placeholder="rituel"
              :class="`${field} w-32 font-mono text-xs`"
              @change="
                updateCallout(i, { type: ($event.target as HTMLInputElement).value })
              "
            >
            <input
              type="color"
              :value="readableColour(e.couleur)"
              class="h-7 w-10 shrink-0 cursor-pointer rounded border border-forte bg-transparent"
              @input="
                updateCallout(i, { couleur: ($event.target as HTMLInputElement).value })
              "
            >
            <input
              type="text"
              :value="e.icone"
              maxlength="2"
              placeholder="☕"
              :class="`${field} w-14 text-center`"
              @change="
                updateCallout(i, { icone: ($event.target as HTMLInputElement).value })
              "
            >
            <span class="min-w-0 flex-1 truncate font-mono text-xs text-faible">
              &gt; [!{{ e.type || '…' }}]
            </span>
            <button
              type="button"
              class="rounded px-1.5 py-1 text-xs text-erreur hover:bg-erreur-fond"
              :title="t('settings.remove')"
              @click="removeCallout(i)"
            >
              ✕
            </button>
          </div>

          <button
            type="button"
            class="mb-4 rounded-md border border-forte px-2.5 py-1 text-sm hover:bg-survol"
            @click="addCallout"
          >
            {{ t('settings.addCallout') }}
          </button>

          <p class="mb-2 text-sm font-medium">{{ t('settings.fonts') }}</p>
          <p class="mb-3 text-xs text-doux">
            {{ t('settings.fontsHint') }}
          </p>

          <div v-for="r in ROLES" :key="r.key" class="mb-2 last:mb-0">
            <div class="flex items-center justify-between gap-3">
              <div class="min-w-0">
                <span class="block text-sm">{{ t(r.label) }}</span>
                <span class="block text-xs text-doux">{{ t(r.aide) }}</span>
              </div>
              <select
                :class="field"
                :value="settings.polices[r.key]"
                @change="setFont(r.key, ($event.target as HTMLSelectElement).value)"
              >
                <option v-for="p in POLICES[r.key]" :key="p.key" :value="p.key">
                  {{ p.labelKey ? t(p.labelKey) : p.name }}
                </option>
                <option :value="CUSTOM">{{ t('settings.custom') }}</option>
              </select>
            </div>
            <input
              v-if="settings.polices[r.key] === CUSTOM"
              type="text"
              :class="`${field} mt-1.5 w-full`"
              :style="{ fontFamily: `var(--police-${r.key})` }"
              :placeholder="t('settings.fontNameHint')"
              :value="settings.policesPerso[r.key]"
              @change="setCustomFont(r.key, ($event.target as HTMLInputElement).value)"
            >
          </div>
        </div>

        <div class="mb-3 flex items-center justify-between gap-4">
          <label for="settings-textSize" class="text-sm">{{
            t('settings.textSize')
          }}</label>
          <div class="flex items-center gap-2">
            <input
              id="settings-textSize"
              type="range"
              min="11"
              max="24"
              :value="settings.tailleTexte"
              @input="
                set('tailleTexte', Number(($event.target as HTMLInputElement).value))
              "
            >
            <span class="w-14 text-right text-sm tabular-nums text-doux">
              {{ settings.tailleTexte }}px
            </span>
          </div>
        </div>

        <div class="flex items-center justify-between gap-4">
          <div>
            <label for="settings-noteWidth" class="text-sm">{{
              t('settings.noteWidth')
            }}</label>
            <p class="text-xs text-doux">{{ t('settings.noteWidthHint') }}</p>
          </div>
          <div class="flex items-center gap-2">
            <input
              id="settings-noteWidth"
              type="range"
              min="480"
              max="1600"
              step="20"
              :value="settings.largeurTexte || DEFAULTS.largeurTexte"
              :disabled="!settings.largeurTexte"
              class="disabled:opacity-40"
              @input="
                set('largeurTexte', Number(($event.target as HTMLInputElement).value))
              "
            >
            <button
              type="button"
              class="rounded-md border border-forte px-2 py-0.5 text-xs"
              :class="!settings.largeurTexte ? 'bg-actif' : 'hover:bg-survol'"
              :title="t('settings.fullWidth')"
              @click="
                set('largeurTexte', settings.largeurTexte ? 0 : DEFAULTS.largeurTexte)
              "
            >
              {{ t('settings.full') }}
            </button>
            <span class="w-14 text-right text-sm tabular-nums text-doux">
              {{ settings.largeurTexte ? `${settings.largeurTexte}px` : '100 %' }}
            </span>
          </div>
        </div>
      </section>

      <!-- ======================================================== features -->
      <!--
        One feature per block, folded by default: the header and the toggle
        come from the registry, and only the feature's own settings stay
        written here. The manifest carries no settings schema yet — the day it
        does, this `v-if` by id disappears.
      -->
      <section class="mb-5 rounded-lg border border-bordure p-4">
        <h3 class="mb-3 text-xs font-semibold uppercase tracking-wide text-doux">
          {{ t('settings.features') }}
        </h3>

        <div
          v-for="f in FEATURES"
          :key="f.id"
          class="mb-2 rounded-lg border border-bordure"
        >
          <div class="flex items-start gap-3 p-3">
            <button
              type="button"
              class="mt-0.5 shrink-0 rounded px-1 text-xs text-faible hover:bg-survol"
              :title="t(deplie.has(f.id) ? 'settings.collapse' : 'settings.expand')"
              :aria-expanded="deplie.has(f.id)"
              @click="toggle(f.id)"
            >
              {{ deplie.has(f.id) ? '▾' : '▸' }}
            </button>

            <button type="button" class="min-w-0 flex-1 text-left" @click="toggle(f.id)">
              <span class="block text-sm font-medium">{{ t(f.label) }}</span>
              <span class="block text-xs text-doux">{{ t(f.description) }}</span>
            </button>

            <input
              v-if="f.reglage"
              type="checkbox"
              class="mt-1 shrink-0"
              :title="t('settings.enable')"
              :checked="settings[f.reglage] !== false"
              @change="set(f.reglage, ($event.target as HTMLInputElement).checked)"
            >
            <span
              v-else
              class="mt-0.5 shrink-0 text-xs text-faible"
              :title="t('settings.alwaysOn')"
              >—</span
            >
          </div>

          <div v-if="deplie.has(f.id)" class="border-t border-bordure px-3 pb-3">
            <p v-if="f.permissions?.length" class="mt-3 text-xs text-faible">
              {{ t('settings.permissions') }} <code>{{ f.permissions.join(', ') }}</code>
            </p>

            <template v-if="f.id === 'formatting'">
              <div class="mt-3 border-t border-bordure pt-3">
                <p class="mb-2 text-xs text-doux">
                  {{ t('formatting.formatOnSaveHint') }}
                </p>

                <label
                  v-for="r in FORMAT_RULES"
                  :key="r"
                  class="mb-1 flex cursor-pointer items-center justify-between gap-4 text-sm"
                >
                  <span class="min-w-0">{{ t(`formatting.${r}`) }}</span>
                  <input
                    type="checkbox"
                    class="shrink-0"
                    :checked="settings.formatRules[r]"
                    @change="
                      updateFormatRule(r, ($event.target as HTMLInputElement).checked)
                    "
                  >
                </label>

                <label
                  class="mt-3 flex cursor-pointer items-start justify-between gap-4 border-t border-bordure pt-3"
                >
                  <span class="min-w-0">
                    <span class="block text-sm">{{ t('formatting.lintNotes') }}</span>
                    <span class="block text-xs text-doux">
                      {{ t('formatting.lintNotesHint') }}
                    </span>
                  </span>
                  <input
                    type="checkbox"
                    class="mt-1 shrink-0"
                    :checked="settings.lintNotes"
                    @change="
                      set('lintNotes', ($event.target as HTMLInputElement).checked)
                    "
                  >
                </label>
              </div>
            </template>

            <template v-if="f.id === 'review'">
              <div class="mt-3 space-y-3 border-t border-bordure pt-3">
                <div class="flex items-start justify-between gap-4">
                  <div class="min-w-0">
                    <label for="review-limit-setting" class="text-sm">{{
                      t('review.limit.setting')
                    }}</label>
                    <p class="text-xs text-doux">{{ t('review.limit.settingHint') }}</p>
                  </div>
                  <input
                    id="review-limit-setting"
                    type="number"
                    min="1"
                    max="100"
                    :class="`${field} w-20 shrink-0`"
                    :value="settings.projectLimit"
                    @change="
                      set(
                        'projectLimit',
                        Number(($event.target as HTMLInputElement).value),
                      )
                    "
                  >
                </div>

                <div class="flex items-start justify-between gap-4">
                  <div class="min-w-0">
                    <label for="review-limit-mode" class="text-sm">{{
                      t('review.limit.mode')
                    }}</label>
                    <p class="text-xs text-doux">{{ t('review.limit.modeHint') }}</p>
                  </div>
                  <select
                    id="review-limit-mode"
                    :class="`${field} shrink-0`"
                    :value="settings.projectLimitMode"
                    @change="
                      set(
                        'projectLimitMode',
                        ($event.target as HTMLSelectElement).value as LimitMode,
                      )
                    "
                  >
                    <option value="block">{{ t('review.limit.modeBlock') }}</option>
                    <option value="warn">{{ t('review.limit.modeWarn') }}</option>
                  </select>
                </div>

                <div class="flex items-center justify-between gap-4">
                  <label for="review-limit-cadence" class="text-sm">{{
                    t('review.limit.cadence')
                  }}</label>
                  <div class="flex items-center gap-2">
                    <input
                      id="review-limit-cadence"
                      type="number"
                      min="1"
                      max="90"
                      :class="`${field} w-20`"
                      :value="settings.cadenceRevue"
                      @change="
                        set(
                          'cadenceRevue',
                          Number(($event.target as HTMLInputElement).value),
                        )
                      "
                    >
                    <select
                      :class="`${field} shrink-0`"
                      :value="settings.cadenceRevueUnite"
                      :title="t('review.limit.unitHint')"
                      @change="
                        set(
                          'cadenceRevueUnite',
                          ($event.target as HTMLSelectElement).value as CadenceUnit,
                        )
                      "
                    >
                      <option value="calendar">{{ t('review.limit.days') }}</option>
                      <option value="working">{{ t('review.limit.workingDays') }}</option>
                    </select>
                  </div>
                </div>
              </div>
            </template>

            <template v-if="f.id === 'cells'">
              <div class="mt-3 border-t border-bordure pt-3">
                <label for="settings-variables" class="block text-sm">{{
                  t('settings.variables')
                }}</label>
                <p class="mb-2 text-xs text-doux">{{ t('settings.variablesHint') }}</p>

                <div
                  v-for="(v, name) in settings.variables"
                  :key="name"
                  class="mb-1 flex gap-2"
                >
                  <input
                    id="settings-variables"
                    type="text"
                    :value="name"
                    :class="`${field} w-40 font-mono text-xs`"
                    @change="
                      renameVariable(
                        String(name),
                        ($event.target as HTMLInputElement).value,
                      )
                    "
                  >
                  <input
                    type="text"
                    :value="v"
                    :class="`${field} min-w-0 flex-1 font-mono text-xs`"
                    @change="
                      updateVariable(
                        String(name),
                        ($event.target as HTMLInputElement).value,
                      )
                    "
                  >
                  <button
                    type="button"
                    class="rounded px-1.5 py-1 text-xs text-erreur hover:bg-erreur-fond"
                    :title="t('settings.remove')"
                    @click="removeVariable(String(name))"
                  >
                    ✕
                  </button>
                </div>

                <button
                  type="button"
                  class="rounded-md border border-forte px-2.5 py-1 text-sm hover:bg-survol"
                  @click="addVariable"
                >
                  {{ t('settings.addVariable') }}
                </button>
              </div>
            </template>

            <template v-if="f.id === 'transcription'">
              <div class="mt-3 border-t border-bordure pt-3">
                <div class="mb-2 flex items-center justify-between gap-4">
                  <label for="settings-language" class="text-sm">{{
                    t('settings.language')
                  }}</label>
                  <select
                    id="settings-language"
                    :class="field"
                    :value="settings.langueTranscription"
                    @change="
                      set(
                        'langueTranscription',
                        ($event.target as HTMLSelectElement).value,
                      )
                    "
                  >
                    <option v-for="l in LANGUAGES" :key="l" :value="l">
                      {{ languageLabel(l) }}
                    </option>
                  </select>
                </div>
                <label for="settings-whisperModel" class="mb-1 block text-sm">{{
                  t('settings.whisperModel')
                }}</label>
                <input
                  id="settings-whisperModel"
                  type="text"
                  :class="`${field} w-full font-mono text-xs`"
                  :value="settings.modeleWhisper"
                  :placeholder="t('settings.whisperPathSample')"
                  @change="
                    set('modeleWhisper', ($event.target as HTMLInputElement).value)
                  "
                >
                <p class="mt-1 text-xs text-doux">
                  Vide : <code>~/.cache/whisper/ggml-tiny.bin</code>
                </p>
              </div>

              <div class="mt-3 border-t border-bordure pt-3">
                <label class="flex cursor-pointer items-start justify-between gap-4">
                  <span class="min-w-0">
                    <span class="block text-sm">{{
                      t('settings.identifySpeakers')
                    }}</span>
                    <!-- v-html : message du catalogue : notre texte -->
                    <span
                      class="block text-xs text-doux"
                      v-html="t('settings.diarisationExplication')"
                    />
                  </span>
                  <input
                    type="checkbox"
                    class="mt-1 shrink-0"
                    :checked="settings.diarisation"
                    @change="
                      set('diarisation', ($event.target as HTMLInputElement).checked)
                    "
                  >
                </label>

                <div v-if="settings.diarisation" class="mt-2 space-y-2">
                  <div>
                    <label
                      for="settings-segmentationModel"
                      class="block text-xs text-doux"
                      >{{
                        t('settings.segmentationModel')
                      }}</label
                    >
                    <input
                      id="settings-segmentationModel"
                      type="text"
                      :class="`${field} w-full font-mono text-xs`"
                      :value="settings.modeleSegmentation"
                      :placeholder="t('settings.segmentationPathSample')"
                      @change="
                        set(
                          'modeleSegmentation',
                          ($event.target as HTMLInputElement).value,
                        )
                      "
                    >
                  </div>
                  <div>
                    <label
                      for="settings-embeddingModel"
                      class="block text-xs text-doux"
                      >{{
                        t('settings.embeddingModel')
                      }}</label
                    >
                    <input
                      id="settings-embeddingModel"
                      type="text"
                      :class="`${field} w-full font-mono text-xs`"
                      :value="settings.modeleEmpreinte"
                      :placeholder="t('settings.embeddingPathSample')"
                      @change="
                        set('modeleEmpreinte', ($event.target as HTMLInputElement).value)
                      "
                    >
                  </div>
                </div>
              </div>
            </template>

            <template v-if="f.id === 'extraction'">
              <div class="mt-3 border-t border-bordure pt-3">
                <div class="mb-2 flex items-center justify-between gap-4">
                  <label for="settings-defaultEngine" class="text-sm">{{
                    t('settings.defaultEngine')
                  }}</label>
                  <select
                    id="settings-defaultEngine"
                    :class="field"
                    :value="settings.moteurExtraction"
                    @change="
                      set('moteurExtraction', ($event.target as HTMLSelectElement).value)
                    "
                  >
                    <option v-for="m in ENGINES" :key="m" :value="m">
                      {{ ENGINE_LABEL[m] }}
                    </option>
                  </select>
                </div>
                <div class="flex items-center justify-between gap-4">
                  <label for="settings-ollamaModel" class="text-sm">{{
                    t('settings.ollamaModel')
                  }}</label>
                  <input
                    id="settings-ollamaModel"
                    type="text"
                    :class="`${field} w-44 font-mono text-xs`"
                    :value="settings.ollamaModel"
                    @change="
                      set('ollamaModel', ($event.target as HTMLInputElement).value)
                    "
                  >
                </div>
                <!-- v-html : message du catalogue : notre texte, jamais une saisie -->
                <p class="mt-2 text-xs text-doux" v-html="t('settings.claudeApiKey')" />
              </div>
            </template>

            <template v-if="f.id === 'quick-capture'">
              <div
                v-if="settings.captureRapide"
                class="mt-3 flex items-center justify-between gap-4 border-t border-bordure pt-3"
              >
                <div>
                  <label for="settings-shortcut" class="text-sm">{{
                    t('settings.shortcut')
                  }}</label>
                  <p class="text-xs text-doux">
                    {{ t('settings.shortcutHint') }} <code>Alt+Space</code>.
                  </p>
                </div>
                <input
                  id="settings-shortcut"
                  type="text"
                  :class="`${field} w-56 font-mono text-xs`"
                  :value="settings.raccourciCapture"
                  @change="
                    set('raccourciCapture', ($event.target as HTMLInputElement).value)
                  "
                >
              </div>
            </template>

            <template v-if="f.id === 'calendar'">
              <p class="mb-3 text-xs text-doux">
                {{ t('settings.calendarUrlHint') }}
              </p>

              <div v-for="c in settings.calendriers" :key="c.id" class="mb-2">
                <div class="mb-1 flex items-center gap-2">
                  <input
                    type="checkbox"
                    :checked="c.active"
                    :title="t(c.active ? 'settings.shown' : 'settings.hidden')"
                    @change="
                      updateCalendar(c.id, {
                        active: ($event.target as HTMLInputElement).checked,
                      })
                    "
                  >
                  <input
                    type="text"
                    :value="c.name"
                    :placeholder="t('settings.name')"
                    :class="`${field} min-w-0 flex-1`"
                    @change="
                      updateCalendar(c.id, {
                        name: ($event.target as HTMLInputElement).value,
                      })
                    "
                  >
                  <button
                    type="button"
                    class="rounded px-1.5 py-1 text-xs text-erreur hover:bg-erreur-fond"
                    :title="t('settings.remove')"
                    @click="removeCalendar(c.id)"
                  >
                    ✕
                  </button>
                </div>
                <input
                  type="url"
                  :value="c.url"
                  :placeholder="t('settings.calendarUrlSample')"
                  :class="`${field} w-full font-mono text-xs`"
                  @change="
                    updateCalendar(c.id, {
                      url: ($event.target as HTMLInputElement).value,
                    })
                  "
                >
              </div>

              <button
                type="button"
                class="rounded-md border border-forte px-2.5 py-1 text-sm hover:bg-survol"
                @click="addCalendar"
              >
                {{ t('settings.addCalendar') }}
              </button>

              <label
                class="mt-3 flex items-center gap-2 border-t border-bordure pt-3 text-sm"
              >
                <span class="flex-1">{{ t('settings.refreshAutomatically') }}</span>
                <select
                  :value="settings.calendrierMinutes"
                  :class="field"
                  @change="
                    set(
                      'calendrierMinutes',
                      Number(($event.target as HTMLSelectElement).value),
                    )
                  "
                >
                  <option v-for="o in INTERVALS" :key="o.minutes" :value="o.minutes">
                    {{ t(o.label) }}
                  </option>
                </select>
              </label>
              <p class="mt-1 text-xs text-doux">
                {{ t('settings.refreshOnFocus') }}
              </p>
            </template>
          </div>
        </div>

        <!-- Semantic search -->
        <div class="mb-2 rounded-lg border border-bordure p-3">
          <label class="flex cursor-pointer items-start justify-between gap-4">
            <span class="min-w-0">
              <span class="block text-sm font-medium">{{
                t('settings.semanticSearch')
              }}</span>
              <span class="block text-xs text-doux">
                {{ t('semantic.description') }}
              </span>
            </span>
            <input
              type="checkbox"
              class="mt-1 shrink-0"
              :checked="settings.rechercheSemantique"
              @change="
                set('rechercheSemantique', ($event.target as HTMLInputElement).checked)
              "
            >
          </label>

          <div v-if="settings.rechercheSemantique">
            <label for="semantic-model" class="mt-3 mb-1 block text-sm">{{
              t('semantic.model')
            }}</label>
            <input
              id="semantic-model"
              type="text"
              :class="`${field} w-full font-mono text-xs`"
              :value="settings.modeleEmbedding"
              @change="set('modeleEmbedding', ($event.target as HTMLInputElement).value)"
            >
            <Embeddings :entities="entities" :index="index" :embedder="embedder" />
          </div>
        </div>

        <!-- Raccourcis -->
        <div class="mb-2 rounded-lg border border-bordure p-3">
          <label class="flex cursor-pointer items-start justify-between gap-4">
            <span class="min-w-0">
              <span class="block text-sm font-medium">{{
                t('settings.vscodeShortcuts')
              }}</span>
              <span class="block text-xs text-doux">
                {{ t('settings.vscodeShortcutsHint') }}
              </span>
            </span>
            <input
              type="checkbox"
              class="mt-1 shrink-0"
              :checked="settings.vscodeShortcuts"
              @change="
                set('vscodeShortcuts', ($event.target as HTMLInputElement).checked)
              "
            >
          </label>
        </div>
      </section>

      <!-- ========================================================= general -->
      <section class="mb-5 rounded-lg border border-bordure p-4">
        <h3 class="mb-3 text-xs font-semibold uppercase tracking-wide text-doux">
          {{ t('settings.general') }}
        </h3>

        <div class="mb-3 flex items-center justify-between gap-4">
          <div>
            <label for="settings-uiLanguage" class="text-sm">{{
              t('settings.uiLanguage')
            }}</label>
            <p class="text-xs text-doux">
              {{ t('settings.uiLanguageHint') }}
            </p>
          </div>
          <select
            id="settings-uiLanguage"
            :class="field"
            :value="settings.langueUI"
            @change="set('langueUI', ($event.target as HTMLSelectElement).value)"
          >
            <option v-for="l in UI_LANGUAGES" :key="l" :value="l">
              {{ UI_LANGUAGE_LABEL[l] }}
            </option>
          </select>
        </div>

        <div class="mb-3 flex items-center justify-between gap-4">
          <label for="settings-noteOpenMode" class="text-sm">{{
            t('settings.noteOpenMode')
          }}</label>
          <select
            id="settings-noteOpenMode"
            :class="field"
            :value="settings.modeNoteDefaut"
            @change="set('modeNoteDefaut', ($event.target as HTMLSelectElement).value)"
          >
            <option v-for="m in NOTE_MODES" :key="m" :value="m">
              {{ t(`noteView.${m}`) }}
            </option>
          </select>
        </div>

        <div class="mb-3 flex items-center justify-between gap-4">
          <div>
            <label for="settings-codeEditor" class="text-sm">{{
              t('settings.codeEditor')
            }}</label>
            <p class="text-xs text-doux">{{ t('settings.repoEditorHint') }}</p>
          </div>
          <select
            id="settings-codeEditor"
            :class="field"
            :value="settings.editeurCode"
            @change="set('editeurCode', ($event.target as HTMLSelectElement).value)"
          >
            <option v-for="e in EDITORS" :key="e" :value="e">
              {{ t(EDITOR_LABEL[e]) }}
            </option>
          </select>
        </div>

        <div class="flex items-center justify-between gap-4">
          <div>
            <label for="settings-dormantAfter" class="text-sm">{{
              t('settings.dormantAfter')
            }}</label>
            <p class="text-xs text-doux">{{ t('settings.thresholdHint') }}</p>
          </div>
          <div class="flex items-center gap-2">
            <input
              id="settings-dormantAfter"
              type="number"
              min="1"
              max="365"
              :class="`${field} w-20`"
              :value="settings.dormantThreshold"
              @change="
                set('dormantThreshold', Number(($event.target as HTMLInputElement).value))
              "
            >
            <span class="text-sm text-doux">{{ t('settings.days') }}</span>
          </div>
        </div>
        <div class="mt-4">
          <Journal
            :journal="journal"
            @cancel="(r: (x: string | null) => void) => emit('cancel', r)"
          />
        </div>
      </section>

      <footer class="mt-4 pt-3">
        <button
          type="button"
          class="text-sm text-doux underline-offset-2 hover:underline"
          @click="emit('reset')"
        >
          {{ t('settings.resetAll') }}
        </button>
      </footer>
    </div>
  </div>
</template>
