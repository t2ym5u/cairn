<script setup lang="ts">
/**
 * Exporting a note, or a set of them.
 *
 * Two formats and no third: **PDF** through the system's print dialog, and
 * **DOCX** written in the browser. No `.odt` — there is no JavaScript writer
 * of comparable quality, it would mean hand-building the ZIP and its XML or
 * adding Pandoc to install, and LibreOffice opens `.docx` perfectly.
 */
import { computed, ref } from 'vue'
import { messageDe } from '../../../domain/errors'
import type { Entity } from '../../../domain/types'
import type { IndexPort, VaultPort } from '../../../ports'
import { useLocale, useT } from '../../../ui/i18n-context'
import { versDocx } from '../adapters/docx'
import { imprimer } from '../adapters/pdf'
import { construire, nomDeFichier } from '../domain/document'
import { resoudreBlocs } from '../domain/resolve'

const props = defineProps<{
  notes: Entity[]
  /** What the selection is, in words. Carried into the document. */
  selection: string
  index: IndexPort
  vault: VaultPort
  base?: string
}>()
const emit = defineEmits<{ fermer: []; ecrit: [chemin: string] }>()

const t = useT()
const locale = useLocale()

const titre = ref(props.notes.length === 1 ? props.notes[0].title : props.selection)
const grouper = ref(props.notes.length > 1)
const resoudre = ref(true)
const busy = ref(false)
const error = ref<string>()

const plusieurs = computed(() => props.notes.length > 1)

/** Builds the document, resolving the query blocks when asked. */
async function document() {
  const notes = resoudre.value
    ? await Promise.all(
        props.notes.map(async (n) => ({
          ...n,
          content: await resoudreBlocs(n.content, props.index),
        })),
      )
    : props.notes

  return construire(notes, {
    titre: titre.value.trim() || props.selection,
    locale: locale.value,
    grouper: grouper.value,
    selection: props.selection,
  })
}

async function enPdf() {
  busy.value = true
  error.value = undefined
  try {
    await imprimer(await document(), props.base)
    emit('fermer')
  } catch (e) {
    error.value = messageDe(e, t)
  } finally {
    busy.value = false
  }
}

async function enDocx() {
  busy.value = true
  error.value = undefined
  try {
    const doc = await document()
    const chemin = `_exports/${nomDeFichier(doc.titre, 'docx')}`
    await props.vault.ecrireBinaire(chemin, await versDocx(doc))
    emit('ecrit', chemin)
    emit('fermer')
  } catch (e) {
    error.value = messageDe(e, t)
  } finally {
    busy.value = false
  }
}

const champ =
  'rounded-md border border-forte bg-transparent px-2 py-1 text-sm outline-none focus:border-focus'
</script>

<template>
  <div class="fixed inset-0 z-50 flex items-center justify-center bg-voile p-8">
    <div class="w-[30rem] max-w-full rounded-xl border border-bordure bg-surface p-5 shadow-xl">
      <h2 class="mb-1 text-sm font-semibold">{{ t('export.titre') }}</h2>
      <p class="mb-4 text-xs text-doux">
        {{ t('export.combien', { n: notes.length }) }}
      </p>

      <label class="mb-1 block text-xs text-doux">{{ t('export.nom') }}</label>
      <input v-model="titre" type="text" :class="`${champ} mb-3 w-full`" />

      <label v-if="plusieurs" class="mb-2 flex cursor-pointer items-center gap-2 text-sm">
        <input v-model="grouper" type="checkbox" />
        {{ t('export.grouper') }}
      </label>

      <label class="mb-4 flex cursor-pointer items-start gap-2 text-sm">
        <input v-model="resoudre" type="checkbox" class="mt-1" />
        <span class="min-w-0">
          <span class="block">{{ t('export.resoudre') }}</span>
          <span class="block text-xs text-doux">{{ t('export.resoudreAide') }}</span>
        </span>
      </label>

      <div class="flex flex-wrap items-center gap-2">
        <button
          class="rounded-md bg-inverse px-3 py-1.5 text-sm font-medium text-sur-inverse hover:opacity-90 disabled:opacity-50"
          :disabled="busy"
          @click="enPdf"
        >
          {{ t('export.pdf') }}
        </button>
        <button
          class="rounded-md border border-forte px-3 py-1.5 text-sm hover:bg-survol disabled:opacity-50"
          :disabled="busy"
          @click="enDocx"
        >
          {{ t('export.docx') }}
        </button>
        <button
          class="ml-auto rounded-md px-2 py-1 text-sm text-doux hover:bg-survol"
          @click="emit('fermer')"
        >
          {{ t('export.annuler') }}
        </button>
      </div>

      <p class="mt-3 text-xs text-faible">{{ t('export.pdfAide') }}</p>

      <pre
        v-if="error"
        class="mt-3 whitespace-pre-wrap rounded-md bg-alerte-fond p-2 font-sans text-xs text-alerte"
        >{{ error }}</pre
      >
    </div>
  </div>
</template>
