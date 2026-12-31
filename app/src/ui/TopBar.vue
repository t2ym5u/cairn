<script setup lang="ts">
import logo from '../assets/cairn.svg?raw'
import type { Template } from '../domain/templates'
import type { Entity, EntityType } from '../domain/types'
import Enregistreur from '../features/audio/ui/Recorder.vue'
import type { Platform } from '../ports'
import Contexte from './AreaFilter.vue'
import { useT } from './i18n-context'
import NouvelleNote from './NewNote.vue'
import { useSettings } from './settings-context'
import Coffres from './Vaults.vue'

/**
 * The application's top bar. It holds no state of its own: every gesture goes
 * up to the root, which owns the vault, the trail and the tabs.
 */
defineProps<{
  platform: Platform
  entities: Entity[]
  folders: string[]
  templates: Template[]
  /** Running inside Tauri, rather than on the mock adapter. */
  natif: boolean
  /** The vault's folder, when no vault picker says it. */
  root: string | null
  atStart: boolean
  atEnd: boolean
  /** A note is open, so there is something to reveal in the sidebar. */
  hasNote: boolean
}>()
const emit = defineEmits<{
  back: []
  forward: []
  toggleSidebar: []
  reveal: []
  palette: []
  openVault: [id: string]
  addVault: []
  create: [type: EntityType, title: string, folder?: string, template?: string]
  recorded: [path: string]
  settings: []
}>()
/** The area the lists are narrowed to; empty for all of them. */
const area = defineModel<string>('area', { required: true })

const t = useT()
const settings = useSettings()

function onCreate(type: EntityType, title: string, folder?: string, template?: string) {
  emit('create', type, title, folder, template)
}
</script>

<template>
  <!--
    Three zones, and a rule for each: on the left what moves one about, in
    the middle where one is, on the right what one does. They used to be
    one row of fifteen controls in no order, and the row did not fit: the
    window may be shrunk to 720 px, nearly everything in it was
    `shrink-0`, and nothing wrapped — so the settings button and the badge
    were pushed past the right edge, out of reach, at the size the
    application itself allows.

    `flex-wrap` is the net under that. At the default 1100 px it never
    fires; narrower, the row breaks rather than spilling.
  -->
  <header
    class="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-bordure px-4 py-2"
  >
    <!-- ------------------------------------------------ getting about -->
    <div class="flex shrink-0 items-center gap-0.5">
      <button
        type="button"
        class="shrink-0 rounded px-1.5 py-1 text-sm text-doux hover:bg-survol hover:text-texte disabled:opacity-30 disabled:hover:bg-transparent"
        :disabled="atStart"
        :title="t('app.goBack')"
        @click="emit('back')"
      >
        ‹
      </button>
      <button
        type="button"
        class="shrink-0 rounded px-1.5 py-1 text-sm text-doux hover:bg-survol hover:text-texte disabled:opacity-30 disabled:hover:bg-transparent"
        :disabled="atEnd"
        :title="t('app.goForward')"
        @click="emit('forward')"
      >
        ›
      </button>
      <button
        type="button"
        class="shrink-0 rounded px-1.5 py-1 text-sm text-doux hover:bg-survol hover:text-texte"
        :title="t(settings.sidebarPliee ? 'app.showSidebar' : 'app.hideSidebar')"
        @click="emit('toggleSidebar')"
      >
        {{ settings.sidebarPliee ? '▸' : '◂' }}
      </button>
      <button
        type="button"
        v-if="hasNote"
        class="shrink-0 rounded px-1.5 py-1 text-sm text-doux hover:bg-survol hover:text-texte"
        :title="t('app.revealCurrentNote')"
        @click="emit('reveal')"
      >
        ◎
      </button>
      <button
        type="button"
        class="shrink-0 rounded px-1.5 py-1 text-sm text-doux hover:bg-survol hover:text-texte"
        :title="t('palette.open')"
        @click="emit('palette')"
      >
        ⌕
      </button>
    </div>

    <span class="h-4 w-px shrink-0 bg-bordure" />

    <!-- ------------------------------------------------- where one is -->
    <!--
      `flex-1` and **no** `min-w-0`: the zone takes the free space so the
      actions sit right, but a flex item allowed to shrink past its own
      content would let these — all `shrink-0` — spill over the actions
      instead of sending the row to a second line. The path inside carries
      the `min-w-0`, because the path is the one thing here that may give
      ground.
    -->
    <div class="flex flex-1 items-center gap-2">
      <!-- v-html: the logo, an SVG of ours, inlined at build time -->
      <span class="shrink-0 text-doux" :title="t('app.cairn')" v-html="logo" />
      <Coffres
        v-if="natif && settings.vaults.length"
        :vaults="settings.vaults"
        :active="settings.coffreActif"
        @open="emit('openVault', $event)"
        @add="emit('addVault')"
      />
      <!--
        The path, only when no vault picker is there to say the same
        thing. The picker carries the name and its menu the path; printing
        the path beside it was the one fact said twice in a row that had
        no room for it.
      -->
      <p v-else class="min-w-0 truncate font-mono text-xs text-doux">
        {{ root ?? t('app.noVaultOpen') }}
      </p>
      <Contexte :entities="entities" :active="area" @change="area = $event" />
      <!--
        The badge, only when it carries something. « Tauri » was printed
        on every launch and told nobody anything; the mock adapter is the
        state worth seeing, because then nothing is written to disk.
      -->
      <span
        v-if="!natif"
        class="shrink-0 rounded-full bg-alerte-fond px-2 py-0.5 text-xs font-medium text-alerte"
        :title="t('app.mockAdapterHint')"
        >{{
          t('app.mockAdapter')
        }}</span
      >
    </div>

    <!-- --------------------------------------------------- doing things -->
    <div class="ml-auto flex shrink-0 items-center gap-2">
      <NouvelleNote :folders="folders" :templates="templates" @create="onCreate" />
      <Enregistreur
        v-if="settings.audio"
        :audio="platform.audio"
        @finished="emit('recorded', $event)"
      />
      <button
        type="button"
        class="rounded-md border border-forte px-2.5 py-1 text-sm hover:bg-survol"
        :title="t('app.settings')"
        @click="emit('settings')"
      >
        ⚙
      </button>
    </div>
  </header>
</template>
