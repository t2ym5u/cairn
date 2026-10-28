<script setup lang="ts">
import { bcp47Tag } from '../domain/i18n'
import { computed, ref } from 'vue'
import {
  agenda,
  shiftBy,
  monthGrid,
  isoDay,
  mondayOf,
  byDay,
  BUCKETS,
  bucket,
  type DueBucket,
} from '../domain/agenda'
import type { CalendarEvent } from '../features/calendar/domain/calendar'
import { isMeeting, type Entity } from '../domain/types'
import { useT, useLocale } from './i18n-context'

const t = useT()
const locale = useLocale()

const props = defineProps<{
  entities: Entity[]
  events: CalendarEvent[]
  errors: string[]
  /** Epoch of the last fetch, or null if nothing has been loaded yet. */
  loadedAt: number | null
}>()
const emit = defineEmits<{ choose: [id: string]; refresh: [] }>()

type View = 'liste' | 'semaine' | 'mois'
const VIEWS: { key: View; label: string }[] = [
  { key: 'liste', label: 'Liste' },
  { key: 'semaine', label: 'Semaine' },
  { key: 'mois', label: 'Mois' },
]

const view = ref<View>('liste')
/** Reference date for the calendar views. The list starts from now instead. */
const anchor = ref(new Date())

const aujourdhui = isoDay(new Date())

/* ------------------------------------------------------------ navigation */

function move(sens: -1 | 1) {
  if (view.value === 'semaine') anchor.value = shiftBy(anchor.value, sens * 7)
  else {
    const d = new Date(anchor.value)
    d.setMonth(d.getMonth() + sens)
    anchor.value = d
  }
}

const period = computed(() => {
  if (view.value === 'semaine') {
    const monday = mondayOf(anchor.value)
    const dimanche = shiftBy(monday, 6)
    const same = monday.getMonth() === dimanche.getMonth()
    const fmt = (d: Date, months: boolean) =>
      d.toLocaleDateString(bcp47Tag(locale.value), {
        day: 'numeric',
        ...(months ? { month: 'long' } : {}),
      })
    return `${fmt(monday, !same)} – ${fmt(dimanche, true)} ${dimanche.getFullYear()}`
  }
  return anchor.value.toLocaleDateString(bcp47Tag(locale.value), {
    month: 'long',
    year: 'numeric',
  })
})

/* ------------------------------------------------------------- vue liste */

const groupes = computed(() => agenda(props.entities))

const byCalendarBucket = computed(() => {
  const buckets = new Map<DueBucket, CalendarEvent[]>()
  for (const e of props.events) {
    const t = bucket(e.start.slice(0, 10))
    // A past appointment took place: it is not « overdue ».
    if (t === 'retard' || t === 'sans-date') continue
    buckets.set(t, [...(buckets.get(t) ?? []), e])
  }
  return buckets
})

const eventsOf = (key: DueBucket) =>
  (byCalendarBucket.value.get(key) ?? []).sort((a, b) => a.start.localeCompare(b.start))

const visibleBuckets = computed(() =>
  BUCKETS.filter(
    (t) =>
      groupes.value.some((g) => g.key === t.key) ||
      (byCalendarBucket.value.get(t.key)?.length ?? 0) > 0,
  ),
)

const linesOf = (key: DueBucket) => groupes.value.find((g) => g.key === key)?.rows ?? []

/* --------------------------------------------------------- vues calendaires */

const days = computed(() => {
  if (view.value === 'semaine') {
    return byDay(props.entities, props.events, mondayOf(anchor.value), 7)
  }
  const g = monthGrid(anchor.value)
  return byDay(props.entities, props.events, g.start, g.dayCount)
})

const anchorMonth = computed(() => anchor.value.getMonth())
const outsideMonth = (date: string) =>
  new Date(`${date}T12:00:00`).getMonth() !== anchorMonth.value

/** The days come from the catalogue: the agenda and the blocks name them alike. */
const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6]
const dayName = (i: number) => t(`day.${i}`)

const dayNumber = (date: string) => Number(date.slice(8, 10))

/* ---------------------------------------------------------------- formats */

const projectTitle = (id?: string) =>
  id ? (props.entities.find((e) => e.id === id)?.title ?? id) : undefined

const shortDay = (iso?: string) =>
  iso
    ? new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString(
        bcp47Tag(locale.value),
        {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
        },
      )
    : '—'

/** « Mis à day à 14:32 » — short, and only once something has been fetched. */
const majLe = computed(() =>
  props.loadedAt === null
    ? ''
    : new Date(props.loadedAt).toLocaleTimeString(bcp47Tag(locale.value), {
        hour: '2-digit',
        minute: '2-digit',
      }),
)

const hour = (e: CalendarEvent) =>
  e.allDay
    ? t('agenda.allDay')
    : new Date(e.start).toLocaleTimeString(bcp47Tag(locale.value), {
        hour: '2-digit',
        minute: '2-digit',
      })
</script>

<template>
  <div class="mx-auto max-w-4xl px-8 py-6">
    <div class="mb-4 flex flex-wrap items-center gap-3">
      <h1 class="text-xl font-semibold">{{ t('agenda.agenda') }}</h1>

      <button
        type="button"
        v-if="majLe"
        class="ml-auto text-xs text-faible hover:text-doux"
        :title="t('agenda.refreshCalendars')"
        @click="emit('refresh')"
      >
        {{ t('agenda.calendarsAt', { hour: majLe }) }}
      </button>

      <div class="flex rounded-md border border-forte" :class="majLe ? '' : 'ml-auto'">
        <button
          type="button"
          v-for="v in VIEWS"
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
        type="button"
        class="rounded px-2 py-1 text-sm hover:bg-survol"
        :title="t('agenda.previousPeriod')"
        @click="move(-1)"
      >
        ‹
      </button>
      <button
        type="button"
        class="rounded px-2 py-1 text-sm hover:bg-survol"
        :title="t('agenda.nextPeriod')"
        @click="move(1)"
      >
        ›
      </button>
      <span class="text-sm font-medium first-letter:uppercase">{{ period }}</span>
      <button
        type="button"
        class="ml-2 rounded-md border border-forte px-2 py-0.5 text-xs hover:bg-survol"
        @click="anchor = new Date()"
      >
        {{ t('agenda.today') }}
      </button>
    </div>

    <div
      v-if="errors.length"
      class="mb-4 rounded-lg border border-alerte-bordure bg-alerte-fond p-3"
    >
      <p v-for="(e, i) in errors" :key="i" class="text-xs text-alerte">{{ e }}</p>
      <button
        type="button"
        class="mt-2 rounded-md border border-forte px-2 py-0.5 text-xs hover:bg-survol"
        @click="emit('refresh')"
      >
        {{ t('agenda.retry') }}
      </button>
    </div>

    <!-- ------------------------------------------------------ liste -->
    <template v-if="view === 'liste'">
      <p class="mb-5 text-sm text-doux">
        {{ t('agenda.subtitle') }}
      </p>

      <p v-if="!visibleBuckets.length" class="text-sm text-doux">
        {{ t('agenda.empty') }}
      </p>

      <section v-for="g in visibleBuckets" :key="g.key" class="mb-5">
        <h2
          class="mb-1.5 text-xs font-semibold uppercase tracking-wide"
          :class="g.key === 'retard' ? 'text-alerte' : 'text-doux'"
        >
          {{ t(g.labelKey) }}
          <span class="ml-1 font-normal tabular-nums text-faible">
            {{ linesOf(g.key).length + eventsOf(g.key).length }}
          </span>
        </h2>

        <ul
          class="divide-y divide-douce rounded-lg border"
          :class="g.key === 'retard' ? 'border-alerte-bordure' : 'border-bordure'"
        >
          <li v-for="e in eventsOf(g.key)" :key="e.id">
            <div class="flex items-baseline gap-3 px-4 py-2">
              <span class="w-24 shrink-0 text-xs tabular-nums text-doux">{{
                hour(e)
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
          <li v-for="l in linesOf(g.key)" :key="l.entity.id">
            <button
              type="button"
              class="flex w-full items-baseline gap-3 px-4 py-2 text-left hover:bg-survol"
              @click="emit('choose', l.entity.id)"
            >
              <span
                class="w-24 shrink-0 text-xs tabular-nums"
                :class="g.key === 'retard' ? 'text-alerte' : 'text-doux'"
                >{{
                  shortDay(l.date)
                }}</span
              >
              <span class="min-w-0 flex-1">
                <span class="block truncate text-sm">{{ l.entity.title }}</span>
                <span
                  v-if="!isMeeting(l.entity) && projectTitle(l.entity.project)"
                  class="block truncate text-xs text-faible"
                  >{{
                    projectTitle(l.entity.project)
                  }}</span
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
          {{ dayName((new Date(`${j.date}T12:00:00`).getDay() + 6) % 7) }}
          {{ dayNumber(j.date) }}
        </h2>

        <p v-if="!j.rows.length && !j.events.length" class="text-xs text-faible">—</p>

        <p
          v-for="e in j.events"
          :key="e.id"
          class="mb-1 truncate rounded bg-survol px-1.5 py-0.5 text-xs"
          :title="`${hour(e)} · ${e.title}`"
        >
          {{ hour(e) }} {{ e.title }}
        </p>

        <button
          type="button"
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
          v-for="n in WEEKDAYS"
          :key="n"
          class="px-1 text-xs font-medium uppercase text-doux"
          >{{
            dayName(n)
          }}</span
        >
      </div>

      <div class="grid grid-cols-7 gap-1">
        <section
          v-for="j in days"
          :key="j.date"
          class="min-h-20 rounded border p-1"
          :class="[
            j.date === aujourdhui ? 'border-lien' : 'border-bordure',
            outsideMonth(j.date) ? 'opacity-40' : '',
          ]"
        >
          <span
            class="mb-0.5 block text-xs tabular-nums"
            :class="j.date === aujourdhui ? 'font-semibold text-lien' : 'text-doux'"
            >{{
              dayNumber(j.date)
            }}</span
          >

          <p
            v-for="e in j.events.slice(0, 2)"
            :key="e.id"
            class="truncate rounded bg-survol px-1 text-xs"
            :title="`${hour(e)} · ${e.title}`"
          >
            {{ e.title }}
          </p>

          <button
            type="button"
            v-for="l in j.rows.slice(0, 3)"
            :key="l.entity.id"
            class="block w-full truncate rounded px-1 text-left text-xs hover:bg-survol"
            :title="l.entity.title"
            @click="emit('choose', l.entity.id)"
          >
            {{ isMeeting(l.entity) ? '▪' : '☐' }} {{ l.entity.title }}
          </button>

          <span
            v-if="j.rows.length + j.events.length > 5"
            class="block px-1 text-xs text-faible"
            >+{{ j.rows.length + j.events.length - 5 }}</span
          >
        </section>
      </div>
    </div>
  </div>
</template>
