<script setup lang="ts">
import type { Platform } from '../../ports'
import { useSettings } from '../settings-context'
import { useT } from '../i18n-context'

/** A project's code repository, one click from its note. */
defineProps<{ repo: string; platform: Platform }>()
const settings = useSettings()
const t = useT()
</script>

<template>
  <section
    class="mb-6 flex flex-wrap items-center gap-3 rounded-lg border border-bordure p-3"
  >
    <span class="min-w-0 flex-1 truncate font-mono text-xs text-doux">
      {{ repo }}
    </span>
    <button
      type="button"
      class="shrink-0 rounded-md border border-forte px-2.5 py-1 text-sm hover:bg-survol"
      @click="platform.shell.ouvrirProjet(repo, settings.editeurCode)"
    >
      {{ t('noteView.openRepo') }}
    </button>
    <button
      type="button"
      class="shrink-0 rounded-md border border-forte px-2.5 py-1 text-sm hover:bg-survol"
      @click="platform.shell.reveal(repo)"
    >
      {{ t('noteView.finder') }}
    </button>
  </section>
</template>
