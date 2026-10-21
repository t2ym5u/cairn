<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { decrire, touchePlusieursNotes, type Entree } from '../domain/journal'
import type { JournalPort } from '../../../ports'

const props = defineProps<{ journal: JournalPort }>()

/**
 * The operation log, most recent first.
 *
 * Read on mount rather than kept in sync: one opens this panel to answer a
 * question after the fact — « which commit do I revert? » — not to watch
 * operations go by.
 */
const entrees = ref<Entree[]>([])
const charge = ref(false)

async function recharger() {
  entrees.value = (await props.journal.lire()).reverse()
  charge.value = true
}

onMounted(recharger)

/** Groups by day: a chronology is read by day, not by timestamp. */
const jours = computed(() => {
  const seaux = new Map<string, Entree[]>()
  for (const e of entrees.value) {
    const jour = e.at.slice(0, 10)
    seaux.set(jour, [...(seaux.get(jour) ?? []), e])
  }
  return [...seaux].map(([jour, lignes]) => ({
    jour,
    label: new Date(`${jour}T12:00:00`).toLocaleDateString('fr-FR', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    }),
    lignes,
  }))
})

const heure = (at: string) =>
  new Date(at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
</script>

<template>
  <div class="rounded-lg border border-bordure p-3">
    <div class="flex items-center gap-2">
      <p class="text-sm font-medium">Journal des opérations</p>
      <button
        class="ml-auto rounded px-1.5 py-0.5 text-xs text-doux hover:bg-survol"
        @click="recharger"
      >Recharger</button>
      <button
        class="rounded px-1.5 py-0.5 text-xs text-doux hover:bg-survol"
        title="Ouvrir le fichier dans le Finder"
        @click="journal.reveler()"
      >Révéler le fichier</button>
    </div>

    <p class="mb-3 text-xs text-doux">
      Ce que Cairn a écrit dans le coffre au-delà de la note que tu éditais :
      renommages, fusions de tags, créations en lot. Git rend ces opérations
      réversibles, mais ne dit pas laquelle a produit un diff — c'est à quoi
      sert cette liste. Elle vit hors du coffre et n'est pas versionnée.
    </p>

    <p v-if="charge && !entrees.length" class="text-xs text-faible">
      Rien encore. Aucune opération de ce genre n'a été faite.
    </p>

    <div v-for="j in jours" :key="j.jour" class="mb-3">
      <h3 class="mb-1 text-xs font-semibold uppercase tracking-wide text-faible">
        {{ j.label }}
      </h3>
      <ul class="space-y-0.5">
        <li
          v-for="(e, i) in j.lignes"
          :key="i"
          class="flex items-baseline gap-2 text-sm"
        >
          <span class="w-10 shrink-0 text-xs tabular-nums text-faible">{{ heure(e.at) }}</span>
          <span :class="touchePlusieursNotes(e.op) ? '' : 'text-doux'">
            {{ decrire(e.op) }}
          </span>
        </li>
      </ul>
    </div>
  </div>
</template>
