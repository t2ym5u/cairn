<script setup lang="ts">
import {
  DEFAULTS,
  EDITORS,
  TOKENS,
  EDITOR_LABEL,
  TOKEN_LABEL,
  NOTE_MODES,
  THEMES,
  CUSTOM,
  POLICES,
  type Token,
  type Settings,
  type FontRole,
} from '../domain/settings'
import type { Callout } from '../domain/callouts'
import { UI_LANGUAGES, type UiLanguage } from '../domain/i18n'
import type { EmbedderPort, IndexPort, JournalPort } from '../ports'
import type { Entity } from '../domain/types'
import { useT } from './i18n-context'
import { computed, ref } from 'vue'
import { FEATURES, type SettingsContext } from '../features'
import SettingField from './SettingField.vue'
import { VERSION } from './releases'

const t = useT()

/**
 * Which features are unfolded.
 *
 * Folded by default: the panel lists nine features, and showing every one's
 * settings at once turned it into the catch-all it is meant to replace.
 * Nothing is persisted — a fold is a reading posture, not a preference.
 */
const deplie = ref(new Set<string>())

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
  whatsNew: []
}>()

/** What a feature's custom settings component may be handed. */
const context = computed<SettingsContext>(() => ({
  settings: props.settings,
  entities: props.entities,
  index: props.index,
  embedder: props.embedder,
  journal: props.journal,
  events: { onCancel: (r: (reason: string | null) => void) => emit('cancel', r) },
}))

const THEME_LABEL: Record<(typeof THEMES)[number], string> = {
  system: 'theme.system',
  clair: 'theme.light',
  sombre: 'theme.dark',
  custom: 'theme.custom',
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
      <header class="mb-4 flex items-baseline gap-3">
        <h1 class="text-xl font-semibold">{{ t('settings.settings') }}</h1>
        <span class="ml-auto text-xs text-faible">
          {{ t('settings.version', { version: VERSION }) }}
        </span>
        <button
          type="button"
          class="text-xs text-lien hover:underline"
          @click="emit('whatsNew')"
        >
          {{ t('whatsNew.open') }}
        </button>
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
        One feature per block, folded by default: the header, the toggle and
        the feature's own settings all come from its manifest (ADR-0017). The
        page names no feature.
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

            <template v-for="(x, i) in f.settings ?? []" :key="i">
              <SettingField
                v-if="!x.when || x.when(settings)"
                :field="x"
                :context="context"
                @update="(patch) => emit('update', patch)"
              />
            </template>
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
