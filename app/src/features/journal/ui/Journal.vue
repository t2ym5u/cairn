<script setup lang="ts">
import { bcp47Tag } from '../../../domain/i18n'
import { computed, onMounted, ref } from 'vue'
import { describeOperation, touchesSeveralNotes, type Entry } from '../domain/journal'
import type { JournalPort } from '../../../ports'
import { useT, useLocale } from '../../../ui/i18n-context'

const t = useT()
const locale = useLocale()

const props = defineProps<{ journal: JournalPort }>()
const emit = defineEmits<{
  /** Returns `null` when the undo succeeded, otherwise the reason for the refusal. */
  cancel: [resolve: (reason: string | null) => void]
}>()

/**
 * The operation log, most recent first.
 *
 * Read on mount rather than kept in sync: one opens this panel to answer a
 * question after the fact — « which commit do I revert? » — not to watch
 * operations go by.
 */
const entryList = ref<Entry[]>([])
const refusal = ref<string>()
const cancellation = ref(false)

/**
 * Undoing the last operation, without leaving the application.
 *
 * Git remains the net for anything older. But reverting a commit means
 * stopping what one is doing, and nobody does that — so the mistake one just
 * made has to be reversible here.
 */
async function cancel() {
  cancellation.value = true
  refusal.value = undefined
  try {
    const reason = await new Promise<string | null>((resolve) => emit('cancel', resolve))
    if (reason) refusal.value = reason
    await reload()
  } finally {
    cancellation.value = false
  }
}
const loaded = ref(false)

async function reload() {
  entryList.value = (await props.journal.readEntries()).reverse()
  loaded.value = true
}

onMounted(reload)

/** Groups by day: a chronology is read by day, not by timestamp. */
const dayCount = computed(() => {
  const buckets = new Map<string, Entry[]>()
  for (const e of entryList.value) {
    const day = e.at.slice(0, 10)
    buckets.set(day, [...(buckets.get(day) ?? []), e])
  }
  return [...buckets].map(([day, lines]) => ({
    day,
    label: new Date(`${day}T12:00:00`).toLocaleDateString(bcp47Tag(locale.value), {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    }),
    lines,
  }))
})

const hour = (at: string) =>
  new Date(at).toLocaleTimeString(bcp47Tag(locale.value), {
    hour: '2-digit',
    minute: '2-digit',
  })
</script>

<template>
  <div class="rounded-lg border border-bordure p-3">
    <div class="flex items-center gap-2">
      <p class="text-sm font-medium">{{ t('journal.title') }}</p>
      <button
        type="button"
        class="ml-auto rounded px-1.5 py-0.5 text-xs text-doux hover:bg-survol disabled:opacity-50"
        :disabled="cancellation || !entryList.length"
        @click="cancel"
      >
        {{ t('journal.undoLast') }}
      </button>
      <button
        type="button"
        class="rounded px-1.5 py-0.5 text-xs text-doux hover:bg-survol"
        @click="reload"
      >
        {{ t('journal.reload') }}
      </button>
      <button
        type="button"
        class="rounded px-1.5 py-0.5 text-xs text-doux hover:bg-survol"
        :title="t('journal.openInFinder')"
        @click="journal.reveal()"
      >
        {{ t('journal.revealFile') }}
      </button>
    </div>

    <p class="mb-3 text-xs text-doux">
      {{ t('journal.subtitle') }}
    </p>

    <p v-if="refusal" class="mb-2 text-xs text-alerte">
      {{ t(`journal.refusal.${refusal}`) }}
    </p>

    <p v-if="loaded && !entryList.length" class="text-xs text-faible">
      {{ t('journal.empty') }}
    </p>

    <div v-for="j in dayCount" :key="j.day" class="mb-3">
      <h3 class="mb-1 text-xs font-semibold uppercase tracking-wide text-faible">
        {{ j.label }}
      </h3>
      <ul class="space-y-0.5">
        <li v-for="(e, i) in j.lines" :key="i" class="flex items-baseline gap-2 text-sm">
          <span class="w-10 shrink-0 text-xs tabular-nums text-faible">{{
            hour(e.at)
          }}</span>
          <span :class="touchesSeveralNotes(e.op) ? '' : 'text-doux'">
            {{ describeOperation(e.op) }}
          </span>
        </li>
      </ul>
    </div>
  </div>
</template>
