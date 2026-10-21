<script setup lang="ts">
import { ref } from 'vue'
import logo from '../assets/cairn.svg?raw'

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
    <span class="mb-5 block h-10 w-10 text-texte" v-html="logo" />

    <h1 class="text-2xl font-semibold">Choisis un coffre pour commencer</h1>
    <p class="mt-2 max-w-prose text-sm text-doux">
      Un coffre est un simple dossier de fichiers Markdown. Cairn y ajoute de la
      structure et des indicateurs ; Obsidian continue de l'ouvrir comme avant.
    </p>

    <div v-if="!native" class="mt-6 rounded-lg border border-warning-bordure bg-warning-fond p-4">
      <p class="text-sm text-warning">
        Cette version tourne dans un navigateur, sur un jeu de notes d'exemple.
        Lance <code>pnpm tauri dev</code> pour ouvrir un vrai coffre.
      </p>
    </div>

    <div v-else class="mt-8 grid gap-4 sm:grid-cols-2">
      <button
        class="rounded-lg border border-bordure bg-surface p-5 text-left hover:bg-survol"
        @click="emit('openExisting')"
      >
        <span class="block text-sm font-medium">Ouvrir un coffre existant</span>
        <span class="mt-1 block text-xs text-doux">
          Un coffre Obsidian, ou n'importe quel dossier de notes Markdown. Rien
          n'y est modifié à l'ouverture.
        </span>
      </button>

      <button
        class="rounded-lg border border-bordure bg-surface p-5 text-left hover:bg-survol"
        @click="emit('createNew')"
      >
        <span class="block text-sm font-medium">Créer un coffre</span>
        <span class="mt-1 block text-xs text-doux">
          Dans un dossier vide. Cairn y dépose deux modèles et une note
          d'exemple — aucun projet ni action inventés.
        </span>
      </button>
    </div>

    <button
      v-if="native"
      class="mt-6 self-start text-xs text-doux underline-offset-2 hover:underline"
      @click="details = !details"
    >
      {{ details ? 'Masquer' : 'Que va écrire Cairn dans mon coffre ?' }}
    </button>

    <div v-if="details && native" class="mt-3 rounded-lg border border-bordure p-4 text-sm">
      <p class="text-doux">
        Cairn écrit dans ton coffre. C'est volontaire — c'est ce qui évite
        d'avoir deux copies qui divergent — mais tu dois savoir quoi :
      </p>
      <ul class="mt-2 space-y-1 text-xs text-doux">
        <li>— le frontmatter des notes que tu édites ;</li>
        <li>— les liens entrants d'une note que tu renommes ou déplaces ;</li>
        <li>— toutes les notes portant un tag que tu renommes ou fusionnes ;</li>
        <li>— <code>.gitignore</code>, complété pour exclure les enregistrements audio ;</li>
        <li>— <code>_fichiers/</code> et <code>_audio/</code>, pour les pièces jointes.</li>
      </ul>
      <p class="mt-3 text-xs text-doux">
        <strong class="text-texte">Garde ton coffre sous Git.</strong> C'est ce qui rend
        ces opérations réversibles, et c'est la raison pour laquelle Cairn
        travaille sur tes notes plutôt que sur une copie : une copie, c'est deux
        vérités qui finissent par diverger.
      </p>
    </div>
  </div>
</template>
