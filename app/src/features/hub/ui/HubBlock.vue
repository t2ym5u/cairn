<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { isAggregate, COLUMN_ORDER, type BlocHub } from '../domain/hub'
import { timeline, colonnes, grille } from '../domain/views'
import { FIELD_TO_CODE, readField } from '../../../domain/fields'
import { bcp47Tag } from '../../../domain/i18n'
import type { Entity } from '../../../domain/types'
import type { QueryField, Group, IndexPort } from '../../../ports'
import GanttChart from '../../../ui/GanttChart.vue'
import { useLocale, useT } from '../../../ui/i18n-context'

const t = useT()
const locale = useLocale()

const props = defineProps<{ block: BlocHub; index: IndexPort }>()
const emit = defineEmits<{ choose: [id: string] }>()

const entities = ref<Entity[]>([])
const groupes = ref<Group[]>([])
const error = ref<string>()
const chargement = ref(true)

watch(
  () => props.block,
  async (block) => {
    chargement.value = true
    error.value = undefined
    try {
      if (isAggregate(block.criterion)) {
        groupes.value = await props.index.agreger(block.criterion)
        entities.value = []
      } else {
        entities.value = (await props.index.chercher(block.criterion)).map(
          (r) => r.entity,
        )
        groupes.value = []
      }
    } catch (e) {
      error.value = e instanceof Error ? e.message : String(e)
    } finally {
      chargement.value = false
    }
  },
  { immediate: true, deep: true },
)

/**
 * Scale of an in-note Gantt.
 *
 * Three months by default, like the standalone view. A block carries no
 * toolbar: a chart dropped into a note is read, not driven — one switches to
 * the Gantt view to explore.
 */
const ECHELLE_BLOC = { weeks: 14, width: 10 }
const maintenant = new Date()

/* ------------------------------------------------------- dispositions */

const JOURS = ['lun', 'mar', 'mer', 'jeu', 'ven', 'sam', 'dim']

const jours = computed(() => grille(entities.value, maintenant))

const planches = computed(() =>
  colonnes(
    entities.value,
    FIELD_TO_CODE[props.block.colonnesPar ?? 'statut'],
    COLUMN_ORDER[props.block.colonnesPar ?? 'statut'] ?? [],
  ),
)

const moments = computed(() => timeline(entities.value))

const dayNumber = (date: string) => Number(date.slice(8, 10))

const longMonth = (mois: string) =>
  new Date(`${mois}-01T12:00:00`).toLocaleDateString(bcp47Tag(locale.value), {
    month: 'long',
    year: 'numeric',
  })

/**
 * Reads a cell through the query vocabulary.
 *
 * `columns` holds what the user typed — `titre`, `statut` — not the entity's
 * own field names. Reading them directly yielded `undefined` on every column,
 * silently, so the table showed a wall of « — ».
 */
const cell = (e: Entity, champ: QueryField): string => {
  const v = readField(e, champ)
  return v === undefined || v === null || v === '' ? '—' : String(v)
}

/** Scaled to the maximum: the bars compare, they do not measure. */
const part = (v: number): number => {
  const max = Math.max(...groupes.value.map((g) => g.value), 0)
  return max > 0 ? v / max : 0
}
</script>

<template>
  <figure class="my-4 rounded-lg border border-bordure bg-surface">
    <figcaption
      v-if="block.title"
      class="border-b border-bordure px-4 py-2 text-sm font-semibold"
    >
      {{ block.title }}
    </figcaption>

    <p v-if="chargement" class="px-4 py-3 text-sm text-doux">…</p>

    <p v-else-if="error" class="px-4 py-3 text-sm text-alerte">{{ error }}</p>

    <!-- compteur : un seul nombre, pas de graphique -->
    <p
      v-else-if="block.view === 'compteur'"
      class="px-4 py-4 text-3xl font-semibold tabular-nums"
    >
      {{
        isAggregate(block.criterion)
          ? groupes.reduce((s, g) => s + g.value, 0)
          : entities.length
      }}
    </p>

    <!-- barres : une seule série, donc pas de légende — le title la nomme -->
    <div v-else-if="block.view === 'barres'" class="space-y-[2px] p-4">
      <p v-if="!groupes.length" class="text-sm text-doux">{{ t('hub.aucunResultat') }}</p>
      <div
        v-for="g in groupes"
        :key="String(g.key)"
        class="grid grid-cols-[8rem_1fr_3rem] items-center gap-2 rounded px-1 py-0.5 hover:bg-survol"
        :title="`${g.key ?? t('hub.nonRenseigne')} : ${g.value}`"
      >
        <span class="truncate text-xs text-doux">
          {{ g.key ?? t('hub.nonRenseigne') }}
        </span>
        <span class="h-2 rounded-sm" :style="{ background: 'var(--viz-piste)' }">
          <span
            class="block h-full rounded-r-[4px]"
            :style="{
              width: `${part(g.value) * 100}%`,
              background: 'var(--viz-serie-1)',
            }"
          />
        </span>
        <span class="text-right text-xs tabular-nums text-doux">{{ g.value }}</span>
      </div>
    </div>

    <!-- calendrier -->
    <div v-else-if="block.view === 'calendrier'" class="p-2">
      <div class="mb-1 grid grid-cols-7 gap-1">
        <span
          v-for="(n, i) in JOURS"
          :key="n"
          class="px-1 text-xs font-medium uppercase text-doux"
          >{{ t(`jour.${i}`) }}</span
        >
      </div>
      <div class="grid grid-cols-7 gap-1">
        <section
          v-for="j in jours"
          :key="j.date"
          class="min-h-16 rounded border border-bordure p-1"
          :class="j.horsMois ? 'opacity-40' : ''"
        >
          <span class="mb-0.5 block text-xs tabular-nums text-doux">
            {{ dayNumber(j.date) }}
          </span>
          <button
            v-for="e in j.entities"
            :key="e.id"
            class="block w-full truncate rounded px-1 text-left text-xs hover:bg-survol"
            :title="e.title"
            @click="emit('choose', e.id)"
          >
            {{ e.title }}
          </button>
        </section>
      </div>
    </div>

    <!-- kanban -->
    <div v-else-if="block.view === 'kanban'" class="overflow-x-auto p-2">
      <p v-if="!entities.length" class="px-2 py-2 text-sm text-doux">
        {{ t('hub.aucunResultat') }}
      </p>
      <div v-else class="flex min-w-max gap-2">
        <section
          v-for="c in planches"
          :key="c.valeur || '__sans__'"
          class="w-48 shrink-0 rounded-lg border border-bordure p-2"
        >
          <h4
            class="mb-1.5 flex items-baseline gap-1.5 text-xs font-semibold uppercase tracking-wide text-doux"
          >
            <span class="min-w-0 flex-1 truncate">{{
              c.valeur || t('hub.sansValeur')
            }}</span>
            <span class="font-normal tabular-nums text-faible">{{
              c.entities.length
            }}</span>
          </h4>
          <button
            v-for="e in c.entities"
            :key="e.id"
            class="mb-1 block w-full truncate rounded bg-survol px-1.5 py-1 text-left text-xs hover:bg-actif"
            :title="e.title"
            @click="emit('choose', e.id)"
          >
            {{ e.title }}
          </button>
        </section>
      </div>
    </div>

    <!-- timeline -->
    <div v-else-if="block.view === 'chronologie'" class="p-2">
      <p v-if="!moments.length" class="px-2 py-2 text-sm text-doux">
        {{ t('hub.aucunResultat') }}
      </p>
      <section v-for="m in moments" :key="m.mois" class="mb-3 last:mb-0">
        <h4
          class="mb-1 text-xs font-semibold uppercase tracking-wide text-faible first-letter:uppercase"
        >
          {{ longMonth(m.mois) }}
        </h4>
        <ul class="border-l border-bordure pl-3">
          <li v-for="e in m.entities" :key="e.id">
            <button
              class="block w-full truncate rounded px-1 py-0.5 text-left text-sm hover:bg-survol"
              :title="e.title"
              @click="emit('choose', e.id)"
            >
              {{ e.title }}
            </button>
          </li>
        </ul>
      </section>
    </div>

    <!-- gantt -->
    <div v-else-if="block.view === 'gantt'" class="p-2">
      <p v-if="!entities.length" class="px-2 py-2 text-sm text-doux">
        {{ t('hub.aucunResultat') }}
      </p>
      <GanttChart
        v-else
        :entities="entities"
        :echelle="ECHELLE_BLOC"
        :anchor="maintenant"
        @choose="emit('choose', $event)"
      />
    </div>

    <!-- liste -->
    <ul v-else-if="block.view === 'liste'" class="divide-y divide-douce">
      <li v-if="!entities.length" class="px-4 py-3 text-sm text-doux">
        {{ t('hub.aucunResultat') }}
      </li>
      <li v-for="e in entities" :key="e.id">
        <button
          class="block w-full px-4 py-1.5 text-left text-sm hover:bg-survol"
          @click="emit('choose', e.id)"
        >
          {{ e.title }}
        </button>
      </li>
    </ul>

    <!-- table -->
    <div v-else class="overflow-x-auto">
      <p v-if="!entities.length" class="px-4 py-3 text-sm text-doux">
        {{ t('hub.aucunResultat') }}
      </p>
      <table v-else class="w-full text-left text-sm">
        <thead>
          <tr class="border-b border-bordure">
            <th
              v-for="c in block.columns"
              :key="c"
              class="px-4 py-1.5 text-xs font-medium text-doux"
            >
              {{ c }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="e in entities"
            :key="e.id"
            class="cursor-pointer border-b border-douce last:border-0 hover:bg-survol"
            @click="emit('choose', e.id)"
          >
            <td v-for="c in block.columns" :key="c" class="px-4 py-1.5">
              {{ cell(e, c) }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </figure>
</template>
