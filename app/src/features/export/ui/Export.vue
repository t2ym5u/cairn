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
import { type Entity, type IndexPort, messageOf, type VaultPort } from '../../api'
import { useLocale, useT } from '../../ui-api'
import { toDocx } from '../adapters/docx'
import { print } from '../adapters/pdf'
import { build, fileName } from '../domain/document'
import { type PaperFence, resolveBlocks } from '../domain/resolve'

const props = defineProps<{
  notes: Entity[]
  /** What the selection is, in words. Carried into the document. */
  selection: string
  index: IndexPort
  vault: VaultPort
  base?: string
  /** The fences that can put themselves on paper — the host knows which. */
  fences: PaperFence[]
}>()
const emit = defineEmits<{ close: []; ecrit: [path: string] }>()

const t = useT()
const locale = useLocale()

const titre = ref(props.notes.length === 1 ? props.notes[0].title : props.selection)
const groupBy = ref(props.notes.length > 1)
const withResults = ref(true)
const busy = ref(false)
const error = ref<string>()

const several = computed(() => props.notes.length > 1)

/** Builds the document, resolving the query blocks when asked. */
async function document() {
  const notes = withResults.value
    ? await Promise.all(
        props.notes.map(async (n) => ({
          ...n,
          content: await resolveBlocks(n.content, props.fences, props.index),
        })),
      )
    : props.notes

  return build(notes, {
    titre: titre.value.trim() || props.selection,
    locale: locale.value,
    groupBy: groupBy.value,
    selection: props.selection,
  })
}

async function enPdf() {
  busy.value = true
  error.value = undefined
  try {
    await print(await document(), props.base)
    emit('close')
  } catch (e) {
    error.value = messageOf(e, t)
  } finally {
    busy.value = false
  }
}

async function enDocx() {
  busy.value = true
  error.value = undefined
  try {
    const doc = await document()
    const path = `_exports/${fileName(doc.titre, 'docx')}`
    await props.vault.ecrireBinaire(path, await toDocx(doc))
    emit('ecrit', path)
    emit('close')
  } catch (e) {
    error.value = messageOf(e, t)
  } finally {
    busy.value = false
  }
}

const champ =
  'rounded-md border border-forte bg-transparent px-2 py-1 text-sm outline-none focus:border-focus'
</script>

<template>
  <div class="fixed inset-0 z-50 flex items-center justify-center bg-voile p-8">
    <div
      class="w-[30rem] max-w-full rounded-xl border border-bordure bg-surface p-5 shadow-xl"
    >
      <h2 class="mb-1 text-sm font-semibold">{{ t('export.title') }}</h2>
      <p class="mb-4 text-xs text-doux">
        {{ t('export.count', { n: notes.length }) }}
      </p>

      <label for="export-documentTitle" class="mb-1 block text-xs text-doux">{{
        t('export.documentTitle')
      }}</label>
      <input
        id="export-documentTitle"
        v-model="titre"
        type="text"
        :class="`${champ} mb-3 w-full`"
      >

      <label v-if="several" class="mb-2 flex cursor-pointer items-center gap-2 text-sm">
        <input v-model="groupBy" type="checkbox">
        {{ t('export.groupBy') }}
      </label>

      <label class="mb-4 flex cursor-pointer items-start gap-2 text-sm">
        <input v-model="withResults" type="checkbox" class="mt-1">
        <span class="min-w-0">
          <span class="block">{{ t('export.resolveBlocks') }}</span>
          <span class="block text-xs text-doux">{{ t('export.resolveBlocksHelp') }}</span>
        </span>
      </label>

      <div class="flex flex-wrap items-center gap-2">
        <button
          type="button"
          class="rounded-md bg-inverse px-3 py-1.5 text-sm font-medium text-sur-inverse hover:opacity-90 disabled:opacity-50"
          :disabled="busy"
          @click="enPdf"
        >
          {{ t('export.pdf') }}
        </button>
        <button
          type="button"
          class="rounded-md border border-forte px-3 py-1.5 text-sm hover:bg-survol disabled:opacity-50"
          :disabled="busy"
          @click="enDocx"
        >
          {{ t('export.docx') }}
        </button>
        <button
          type="button"
          class="ml-auto rounded-md px-2 py-1 text-sm text-doux hover:bg-survol"
          @click="emit('close')"
        >
          {{ t('export.cancel') }}
        </button>
      </div>

      <p class="mt-3 text-xs text-faible">{{ t('export.pdfHint') }}</p>

      <pre
        v-if="error"
        class="mt-3 whitespace-pre-wrap rounded-md bg-alerte-fond p-2 font-sans text-xs text-alerte"
      >{{ error }}</pre>
    </div>
  </div>
</template>
