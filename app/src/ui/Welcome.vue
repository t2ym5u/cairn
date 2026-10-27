<script setup lang="ts">
import { ref } from 'vue'
import logo from '../assets/cairn.svg?raw'
import { useT } from './i18n-context'

const t = useT()

const props = defineProps<{ native: boolean }>()
const emit = defineEmits<{ openExisting: []; createNew: [] }>()

/**
 * Explains what the application is about to do, before it touches anything.
 *
 * Cairn writes into the vault — frontmatter edits, renames that rewrite inbound
 * links, tag merges. Saying so up front is what makes working in place
 * acceptable; the alternative, keeping a copy, would mean two sources of truth
 * and guaranteed divergence.
 */
const details = ref(false)
void props
</script>

<template>
  <div class="mx-auto flex min-h-full max-w-2xl flex-col justify-center px-8 py-12">
    <!-- eslint-disable-next-line vue/no-v-html -- le logo, un SVG à nous, inclus à la compilation -->
    <span class="mb-5 block h-10 w-10 text-texte" v-html="logo" />

    <h1 class="text-2xl font-semibold">
      {{ t('welcome.choisisUnCoffrePourCommencer') }}
    </h1>
    <p class="mt-2 max-w-prose text-sm text-doux">
      {{ t('welcome.unCoffreEstUnSimple') }}
    </p>

    <div
      v-if="!native"
      class="mt-6 rounded-lg border border-warning-bordure bg-warning-fond p-4"
    >
      <p class="text-sm text-warning">
        Cette version tourne dans un navigateur, sur un jeu de notes d'exemple. Lance
        <code>pnpm tauri dev</code> pour ouvrir un vrai coffre.
      </p>
    </div>

    <div v-else class="mt-8 grid gap-4 sm:grid-cols-2">
      <button
        class="rounded-lg border border-bordure bg-surface p-5 text-left hover:bg-survol"
        @click="emit('openExisting')"
      >
        <span class="block text-sm font-medium">{{
          t('welcome.ouvrirUnCoffreExistant')
        }}</span>
        <span class="mt-1 block text-xs text-doux">
          {{ t('welcome.unCoffreObsidianOuN') }}
        </span>
      </button>

      <button
        class="rounded-lg border border-bordure bg-surface p-5 text-left hover:bg-survol"
        @click="emit('createNew')"
      >
        <span class="block text-sm font-medium">{{ t('welcome.creerUnCoffre') }}</span>
        <span class="mt-1 block text-xs text-doux">
          {{ t('welcome.dansUnDossierVideCairn') }}
        </span>
      </button>
    </div>

    <button
      v-if="native"
      class="mt-6 self-start text-xs text-doux underline-offset-2 hover:underline"
      @click="details = !details"
    >
      {{ t(details ? 'welcome.masquer' : 'welcome.queVaEcrireCairn') }}
    </button>

    <div
      v-if="details && native"
      class="mt-3 rounded-lg border border-bordure p-4 text-sm"
    >
      <p class="text-doux">
        {{ t('welcome.cairnEcritDansTonCoffre') }}
      </p>
      <ul class="mt-2 space-y-1 text-xs text-doux">
        <li>{{ t('welcome.leFrontmatterDesNotesQue') }}</li>
        <li>{{ t('welcome.lesLiensEntrantsDUne') }}</li>
        <li>{{ t('welcome.toutesLesNotesPortantUn') }}</li>
        <!-- eslint-disable-next-line vue/no-v-html -- message du catalogue : notre texte -->
        <li v-html="t('welcome.leGitignore')" />
        <!-- eslint-disable-next-line vue/no-v-html -- message du catalogue : notre texte -->
        <li v-html="t('welcome.lesDossiersDePiecesJointes')" />
      </ul>
      <!-- eslint-disable-next-line vue/no-v-html -- message du catalogue : notre texte -->
      <p class="mt-3 text-xs text-doux" v-html="t('welcome.gitEstLeFilet')" />
    </div>
  </div>
</template>
