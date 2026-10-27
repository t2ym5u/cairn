<script setup lang="ts">
import { bcp47Tag } from '../../../domain/i18n'
import { computed, onMounted, ref } from 'vue'
import { describeOperation, touchesSeveralNotes, type Entree } from '../domain/journal'
import type { JournalPort } from '../../../ports'
import { useT, useLocale } from '../../../ui/i18n-context'

const t = useT()
const locale = useLocale()

const props = defineProps<{ journal: JournalPort }>()
const emit = defineEmits<{
  /** Rend `null` si l'annulation a réussi, sinon la raison du refus. */
  annuler: [resolve: (raison: string | null) => void]
}>()

/**
 * The operation log, most recent first.
 *
 * Read on mount rather than kept in sync: one opens this panel to answer a
 * question after the fact — « which commit do I revert? » — not to watch
 * operations go by.
 */
const entrees = ref<Entree[]>([])
const refus = ref<string>()
const annulation = ref(false)

/**
 * Undoing the last operation, without leaving the application.
 *
 * Git remains the net for anything older. But reverting a commit means
 * stopping what one is doing, and nobody does that — so the mistake one just
 * made has to be reversible here.
 */
async function annuler() {
  annulation.value = true
  refus.value = undefined
  try {
    const raison = await new Promise<string | null>((resolve) => emit('annuler', resolve))
    if (raison) refus.value = raison
    await recharger()
  } finally {
    annulation.value = false
  }
}
const charge = ref(false)

async function recharger() {
  entrees.value = (await props.journal.lire()).reverse()
  charge.value = true
}

onMounted(recharger)

/** Groups by day: a chronology is read by day, not by timestamp. */
const jours = computed(() => {
  const buckets = new Map<string, Entree[]>()
  for (const e of entrees.value) {
    const jour = e.at.slice(0, 10)
    buckets.set(jour, [...(buckets.get(jour) ?? []), e])
  }
  return [...buckets].map(([jour, lignes]) => ({
    jour,
    label: new Date(`${jour}T12:00:00`).toLocaleDateString(bcp47Tag(locale.value), {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    }),
    lignes,
  }))
})

const heure = (at: string) =>
  new Date(at).toLocaleTimeString(bcp47Tag(locale.value), {
    hour: '2-digit',
    minute: '2-digit',
  })
</script>

<template>
  <div class="rounded-lg border border-bordure p-3">
    <div class="flex items-center gap-2">
      <p class="text-sm font-medium">{{ t('journal.journalDesOperations') }}</p>
      <button
        class="ml-auto rounded px-1.5 py-0.5 text-xs text-doux hover:bg-survol disabled:opacity-50"
        :disabled="annulation || !entrees.length"
        @click="annuler"
      >
        {{ t('journal.annulerDerniere') }}
      </button>
      <button
        class="rounded px-1.5 py-0.5 text-xs text-doux hover:bg-survol"
        @click="recharger"
      >
        {{ t('journal.recharger') }}
      </button>
      <button
        class="rounded px-1.5 py-0.5 text-xs text-doux hover:bg-survol"
        :title="t('journal.ouvrirLeFichierDansLe')"
        @click="journal.reveler()"
      >
        {{ t('journal.revelerLeFichier') }}
      </button>
    </div>

    <p class="mb-3 text-xs text-doux">
      {{ t('journal.ceQueCairnAEcrit') }}
    </p>

    <p v-if="refus" class="mb-2 text-xs text-alerte">
      {{ t(`journal.refus.${refus}`) }}
    </p>

    <p v-if="charge && !entrees.length" class="text-xs text-faible">
      {{ t('journal.rienEncoreAucuneOperationDe') }}
    </p>

    <div v-for="j in jours" :key="j.jour" class="mb-3">
      <h3 class="mb-1 text-xs font-semibold uppercase tracking-wide text-faible">
        {{ j.label }}
      </h3>
      <ul class="space-y-0.5">
        <li v-for="(e, i) in j.lignes" :key="i" class="flex items-baseline gap-2 text-sm">
          <span class="w-10 shrink-0 text-xs tabular-nums text-faible">{{
            heure(e.at)
          }}</span>
          <span :class="touchesSeveralNotes(e.op) ? '' : 'text-doux'">
            {{ describeOperation(e.op) }}
          </span>
        </li>
      </ul>
    </div>
  </div>
</template>
