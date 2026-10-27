<script setup lang="ts">
import { etiquetteBcp47 } from '../domain/i18n'
import { computed, ref } from 'vue'
import {
  agenda,
  decaler,
  grilleMois,
  jourIso,
  lundiDe,
  parJour,
  TRANCHES,
  tranche,
  type Echeance,
} from '../domain/agenda'
import type { EvenementCalendrier } from '../features/calendar/domain/calendar'
import { isMeeting, type Entity } from '../domain/types'
import { useT, useLocale } from './i18n-context'

const t = useT()
const locale = useLocale()

const props = defineProps<{
  entities: Entity[]
  evenements: EvenementCalendrier[]
  erreurs: string[]
  /** Epoch of the last fetch, or null if nothing has been loaded yet. */
  chargeA: number | null
}>()
const emit = defineEmits<{ choose: [id: string]; refresh: [] }>()

type View = 'liste' | 'semaine' | 'mois'
const VUES: { key: View; label: string }[] = [
  { key: 'liste', label: 'Liste' },
  { key: 'semaine', label: 'Semaine' },
  { key: 'mois', label: 'Mois' },
]

const view = ref<View>('liste')
/** Reference date for the calendar views. The list starts from now instead. */
const anchor = ref(new Date())

const aujourdhui = jourIso(new Date())

/* ------------------------------------------------------------ navigation */

function move(sens: -1 | 1) {
  if (view.value === 'semaine') anchor.value = decaler(anchor.value, sens * 7)
  else {
    const d = new Date(anchor.value)
    d.setMonth(d.getMonth() + sens)
    anchor.value = d
  }
}

const periode = computed(() => {
  if (view.value === 'semaine') {
    const lundi = lundiDe(anchor.value)
    const dimanche = decaler(lundi, 6)
    const meme = lundi.getMonth() === dimanche.getMonth()
    const fmt = (d: Date, months: boolean) =>
      d.toLocaleDateString(etiquetteBcp47(locale.value), {
        day: 'numeric',
        ...(months ? { month: 'long' } : {}),
      })
    return `${fmt(lundi, !meme)} – ${fmt(dimanche, true)} ${dimanche.getFullYear()}`
  }
  return anchor.value.toLocaleDateString(etiquetteBcp47(locale.value), {
    month: 'long',
    year: 'numeric',
  })
})

/* ------------------------------------------------------------- vue liste */

const groupes = computed(() => agenda(props.entities))

const parTrancheCalendrier = computed(() => {
  const seaux = new Map<Echeance, EvenementCalendrier[]>()
  for (const e of props.evenements) {
    const t = tranche(e.start.slice(0, 10))
    // A past appointment took place: it is not « overdue ».
    if (t === 'retard' || t === 'sans-date') continue
    seaux.set(t, [...(seaux.get(t) ?? []), e])
  }
  return seaux
})

const evenementsDe = (key: Echeance) =>
  (parTrancheCalendrier.value.get(key) ?? []).sort((a, b) =>
    a.start.localeCompare(b.start),
  )

const tranchesVisibles = computed(() =>
  TRANCHES.filter(
    (t) =>
      groupes.value.some((g) => g.key === t.key) ||
      (parTrancheCalendrier.value.get(t.key)?.length ?? 0) > 0,
  ),
)

const lignesDe = (key: Echeance) => groupes.value.find((g) => g.key === key)?.rows ?? []

/* --------------------------------------------------------- vues calendaires */

const days = computed(() => {
  if (view.value === 'semaine') {
    return parJour(props.entities, props.evenements, lundiDe(anchor.value), 7)
  }
  const g = grilleMois(anchor.value)
  return parJour(props.entities, props.evenements, g.start, g.nbJours)
})

const moisAncre = computed(() => anchor.value.getMonth())
const horsMois = (date: string) =>
  new Date(`${date}T12:00:00`).getMonth() !== moisAncre.value

/** Les jours viennent du catalogue : l'agenda et les blocs les nomment pareil. */
const JOURS_SEMAINE = [0, 1, 2, 3, 4, 5, 6]
const nomJour = (i: number) => t(`jour.${i}`)

const numeroJour = (date: string) => Number(date.slice(8, 10))

/* ---------------------------------------------------------------- formats */

const titreProjet = (id?: string) =>
  id ? (props.entities.find((e) => e.id === id)?.title ?? id) : undefined

const jourCourt = (iso?: string) =>
  iso
    ? new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString(
        etiquetteBcp47(locale.value),
        {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
        },
      )
    : '—'

/** « Mis à jour à 14:32 » — short, and only once something has been fetched. */
const majLe = computed(() =>
  props.chargeA === null
    ? ''
    : new Date(props.chargeA).toLocaleTimeString(etiquetteBcp47(locale.value), {
        hour: '2-digit',
        minute: '2-digit',
      }),
)

const heure = (e: EvenementCalendrier) =>
  e.journeeEntiere
    ? t('agenda.journee')
    : new Date(e.start).toLocaleTimeString(etiquetteBcp47(locale.value), {
        hour: '2-digit',
        minute: '2-digit',
      })
</script>

<template>
  <div class="mx-auto max-w-4xl px-8 py-6">
    <div class="mb-4 flex flex-wrap items-center gap-3">
      <h1 class="text-xl font-semibold">{{ t('agenda.agenda') }}</h1>

      <button
        v-if="majLe"
        class="ml-auto text-xs text-faible hover:text-doux"
        :title="t('agenda.rafraichirLesCalendriers')"
        @click="emit('refresh')"
      >
        {{ t('agenda.calendriersA', { heure: majLe }) }}
      </button>

      <div class="flex rounded-md border border-forte" :class="majLe ? '' : 'ml-auto'">
        <button
          v-for="v in VUES"
          :key="v.key"
          class="px-2.5 py-1 text-sm first:rounded-l-md last:rounded-r-md"
          :class="view === v.key ? 'bg-actif' : 'hover:bg-survol'"
          @click="view = v.key"
        >
          {{ v.label }}
        </button>
      </div>
    </div>

    <div v-if="view !== 'liste'" class="mb-4 flex items-center gap-2">
      <button
        class="rounded px-2 py-1 text-sm hover:bg-survol"
        :title="t('agenda.periodePrecedente')"
        @click="move(-1)"
      >
        ‹
      </button>
      <button
        class="rounded px-2 py-1 text-sm hover:bg-survol"
        :title="t('agenda.periodeSuivante')"
        @click="move(1)"
      >
        ›
      </button>
      <span class="text-sm font-medium first-letter:uppercase">{{ periode }}</span>
      <button
        class="ml-2 rounded-md border border-forte px-2 py-0.5 text-xs hover:bg-survol"
        @click="anchor = new Date()"
      >
        {{ t('agenda.aujourdHui') }}
      </button>
    </div>

    <div
      v-if="erreurs.length"
      class="mb-4 rounded-lg border border-alerte-bordure bg-alerte-fond p-3"
    >
      <p v-for="(e, i) in erreurs" :key="i" class="text-xs text-alerte">{{ e }}</p>
      <button
        class="mt-2 rounded-md border border-forte px-2 py-0.5 text-xs hover:bg-survol"
        @click="emit('refresh')"
      >
        {{ t('agenda.reessayer') }}
      </button>
    </div>

    <!-- ------------------------------------------------------ liste -->
    <template v-if="view === 'liste'">
      <p class="mb-5 text-sm text-doux">
        {{ t('agenda.actionsOuvertesEtReunionsA') }}
      </p>

      <p v-if="!tranchesVisibles.length" class="text-sm text-doux">
        {{ t('agenda.rienALHorizonAucune') }}
      </p>

      <section v-for="g in tranchesVisibles" :key="g.key" class="mb-5">
        <h2
          class="mb-1.5 text-xs font-semibold uppercase tracking-wide"
          :class="g.key === 'retard' ? 'text-alerte' : 'text-doux'"
        >
          {{ t(g.labelKey) }}
          <span class="ml-1 font-normal tabular-nums text-faible">
            {{ lignesDe(g.key).length + evenementsDe(g.key).length }}
          </span>
        </h2>

        <ul
          class="divide-y divide-douce rounded-lg border"
          :class="g.key === 'retard' ? 'border-alerte-bordure' : 'border-bordure'"
        >
          <li v-for="e in evenementsDe(g.key)" :key="e.id">
            <div class="flex items-baseline gap-3 px-4 py-2">
              <span class="w-24 shrink-0 text-xs tabular-nums text-doux">{{
                heure(e)
              }}</span>
              <span class="min-w-0 flex-1">
                <span class="block truncate text-sm">{{ e.title }}</span>
                <span v-if="e.lieu" class="block truncate text-xs text-faible">{{
                  e.lieu
                }}</span>
              </span>
              <span class="shrink-0 text-xs text-faible">{{ e.calendrier }}</span>
            </div>
          </li>
          <li v-for="l in lignesDe(g.key)" :key="l.entity.id">
            <button
              class="flex w-full items-baseline gap-3 px-4 py-2 text-left hover:bg-survol"
              @click="emit('choose', l.entity.id)"
            >
              <span
                class="w-24 shrink-0 text-xs tabular-nums"
                :class="g.key === 'retard' ? 'text-alerte' : 'text-doux'"
                >{{ jourCourt(l.date) }}</span
              >
              <span class="min-w-0 flex-1">
                <span class="block truncate text-sm">{{ l.entity.title }}</span>
                <span
                  v-if="!isMeeting(l.entity) && titreProjet(l.entity.project)"
                  class="block truncate text-xs text-faible"
                  >{{ titreProjet(l.entity.project) }}</span
                >
              </span>
              <span class="shrink-0 text-xs text-faible">
                {{ isMeeting(l.entity) ? t('type.reunion') : l.entity.status }}
              </span>
            </button>
          </li>
        </ul>
      </section>
    </template>

    <!-- ----------------------------------------------------- semaine -->
    <div v-else-if="view === 'semaine'" class="grid grid-cols-1 gap-2 sm:grid-cols-7">
      <section
        v-for="j in days"
        :key="j.date"
        class="rounded-lg border p-2"
        :class="j.date === aujourdhui ? 'border-lien' : 'border-bordure'"
      >
        <h2
          class="mb-1.5 text-xs font-semibold uppercase"
          :class="j.date === aujourdhui ? 'text-lien' : 'text-doux'"
        >
          {{ nomJour((new Date(`${j.date}T12:00:00`).getDay() + 6) % 7) }}
          {{ numeroJour(j.date) }}
        </h2>

        <p v-if="!j.rows.length && !j.evenements.length" class="text-xs text-faible">—</p>

        <p
          v-for="e in j.evenements"
          :key="e.id"
          class="mb-1 truncate rounded bg-survol px-1.5 py-0.5 text-xs"
          :title="`${heure(e)} · ${e.title}`"
        >
          {{ heure(e) }} {{ e.title }}
        </p>

        <button
          v-for="l in j.rows"
          :key="l.entity.id"
          class="mb-1 block w-full truncate rounded px-1.5 py-0.5 text-left text-xs hover:bg-survol"
          :class="isMeeting(l.entity) ? 'text-doux' : ''"
          :title="l.entity.title"
          @click="emit('choose', l.entity.id)"
        >
          {{ isMeeting(l.entity) ? '▪' : '☐' }} {{ l.entity.title }}
        </button>
      </section>
    </div>

    <!-- -------------------------------------------------------- mois -->
    <div v-else>
      <div class="mb-1 grid grid-cols-7 gap-1">
        <span
          v-for="n in JOURS_SEMAINE"
          :key="n"
          class="px-1 text-xs font-medium uppercase text-doux"
          >{{ nomJour(n) }}</span
        >
      </div>

      <div class="grid grid-cols-7 gap-1">
        <section
          v-for="j in days"
          :key="j.date"
          class="min-h-20 rounded border p-1"
          :class="[
            j.date === aujourdhui ? 'border-lien' : 'border-bordure',
            horsMois(j.date) ? 'opacity-40' : '',
          ]"
        >
          <span
            class="mb-0.5 block text-xs tabular-nums"
            :class="j.date === aujourdhui ? 'font-semibold text-lien' : 'text-doux'"
            >{{ numeroJour(j.date) }}</span
          >

          <p
            v-for="e in j.evenements.slice(0, 2)"
            :key="e.id"
            class="truncate rounded bg-survol px-1 text-xs"
            :title="`${heure(e)} · ${e.title}`"
          >
            {{ e.title }}
          </p>

          <button
            v-for="l in j.rows.slice(0, 3)"
            :key="l.entity.id"
            class="block w-full truncate rounded px-1 text-left text-xs hover:bg-survol"
            :title="l.entity.title"
            @click="emit('choose', l.entity.id)"
          >
            {{ isMeeting(l.entity) ? '▪' : '☐' }} {{ l.entity.title }}
          </button>

          <span
            v-if="j.rows.length + j.evenements.length > 5"
            class="block px-1 text-xs text-faible"
            >+{{ j.rows.length + j.evenements.length - 5 }}</span
          >
        </section>
      </div>
    </div>
  </div>
</template>
