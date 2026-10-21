<script setup lang="ts">
import { nextTick, onMounted, ref } from 'vue'
import { nouvelleEntite } from '../domain/creation'
import type { Platform } from '../ports'

const props = defineProps<{ platform: Platform; fermer: () => void }>()

/** Dossier des captures : volontairement à part, pour être trié ensuite. */
const DOSSIER = 'inbox'

const texte = ref('')
const champ = ref<HTMLTextAreaElement>()
const erreur = ref<string>()
const occupe = ref(false)

onMounted(async () => {
  await nextTick()
  champ.value?.focus()
})

/** Le title est la première ligne ; le reste devient le corps. */
async function capturer() {
  const brut = texte.value.trim()
  if (!brut || occupe.value) return
  occupe.value = true
  erreur.value = undefined
  try {
    const [premiere, ...reste] = brut.split('\n')
    const existants = (await props.platform.vault.lister()).map((e) => e.id)
    const base = nouvelleEntite('note', premiere.trim(), existants, DOSSIER)
    const corps = reste.join('\n').trim()
    const ecrite = await props.platform.vault.ecrire({
      ...base,
      content: corps ? `${corps}\n` : '',
      tags: ['capture'],
    })
    await props.platform.index.majEntite(ecrite)
    texte.value = ''
    props.fermer()
  } catch (e) {
    erreur.value = e instanceof Error ? e.message : String(e)
  } finally {
    occupe.value = false
  }
}

function surTouche(e: KeyboardEvent) {
  if (e.key === 'Escape') {
    texte.value = ''
    props.fermer()
  } else if (e.key === 'Enter' && !e.shiftKey) {
    // Entrée capture, Maj+Entrée passe à la ligne : la capture doit être
    // plus rapide que la mise en forme.
    e.preventDefault()
    void capturer()
  }
}
</script>

<template>
  <div class="flex h-full flex-col bg-surface p-3">
    <textarea
      ref="champ"
      v-model="texte"
      rows="3"
      placeholder="Jeter une note… (Entrée pour capturer, Maj+Entrée pour une nouvelle ligne)"
      class="flex-1 resize-none rounded-md border border-forte bg-transparent px-2 py-1.5 text-sm outline-none placeholder:text-faible focus:border-focus"
      @keydown="surTouche"
    />

    <div class="mt-2 flex items-center gap-2">
      <span class="text-xs text-faible">
        {{ erreur ? '' : `Rangé dans ${DOSSIER}/ et marqué « capture »` }}
      </span>
      <span v-if="erreur" class="min-w-0 flex-1 truncate text-xs text-erreur">{{ erreur }}</span>
      <button
        class="ml-auto rounded-md bg-inverse px-3 py-1 text-sm font-medium text-sur-inverse hover:opacity-90 disabled:opacity-50"
        :disabled="!texte.trim() || occupe"
        @click="capturer"
      >Capturer</button>
    </div>
  </div>
</template>
