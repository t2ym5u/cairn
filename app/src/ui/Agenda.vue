<script setup lang="ts">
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
import type { EvenementCalendrier } from '../domain/calendrier'
import { isMeeting, type Entity } from '../domain/types'

const props = defineProps<{
  entites: Entity[]
  evenements: EvenementCalendrier[]
  erreurs: string[]
}>()
const emit = defineEmits<{ choisir: [id: string]; rafraichir: [] }>()

type Vue = 'liste' | 'semaine' | 'mois'
const VUES: { cle: Vue; libelle: string }[] = [
  { cle: 'liste', libelle: 'Liste' },
  { cle: 'semaine', libelle: 'Semaine' },
  { cle: 'mois', libelle: 'Mois' },
]

const vue = ref<Vue>('liste')
/** Date de référence des vues calendaires. La liste, elle, part de maintenant. */
const ancre = ref(new Date())

const aujourdhui = jourIso(new Date())

/* ------------------------------------------------------------ navigation */

function deplacer(sens: -1 | 1) {
  if (vue.value === 'semaine') ancre.value = decaler(ancre.value, sens * 7)
  else {
    const d = new Date(ancre.value)
    d.setMonth(d.getMonth() + sens)
    ancre.value = d
  }
}

const periode = computed(() => {
  if (vue.value === 'semaine') {
    const lundi = lundiDe(ancre.value)
    const dimanche = decaler(lundi, 6)
    const meme = lundi.getMonth() === dimanche.getMonth()
    const fmt = (d: Date, mois: boolean) =>
      d.toLocaleDateString('fr-FR', { day: 'numeric', ...(mois ? { month: 'long' } : {}) })
    return `${fmt(lundi, !meme)} – ${fmt(dimanche, true)} ${dimanche.getFullYear()}`
  }
  return ancre.value.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })
})

/* ------------------------------------------------------------- vue liste */

const groupes = computed(() => agenda(props.entites))

const parTrancheCalendrier = computed(() => {
  const seaux = new Map<Echeance, EvenementCalendrier[]>()
  for (const e of props.evenements) {
    const t = tranche(e.start.slice(0, 10))
    // Un rendez-vous passé a eu lieu : il n'est pas « en retard ».
    if (t === 'retard' || t === 'sans-date') continue
    seaux.set(t, [...(seaux.get(t) ?? []), e])
  }
  return seaux
})

const evenementsDe = (cle: Echeance) =>
  (parTrancheCalendrier.value.get(cle) ?? []).sort((a, b) => a.debut.localeCompare(b.debut))

const tranchesVisibles = computed(() =>
  TRANCHES.filter(
    (t) =>
      groupes.value.some((g) => g.cle === t.cle) ||
      (parTrancheCalendrier.value.get(t.cle)?.length ?? 0) > 0,
  ),
)

const lignesDe = (cle: Echeance) => groupes.value.find((g) => g.cle === cle)?.lignes ?? []

/* --------------------------------------------------------- vues calendaires */

const jours = computed(() => {
  if (vue.value === 'semaine') {
    return parJour(props.entites, props.evenements, lundiDe(ancre.value), 7)
  }
  const g = grilleMois(ancre.value)
  return parJour(props.entites, props.evenements, g.debut, g.nbJours)
})

const moisAncre = computed(() => ancre.value.getMonth())
const horsMois = (date: string) => new Date(`${date}T12:00:00`).getMonth() !== moisAncre.value

const JOURS_SEMAINE = ['lun', 'mar', 'mer', 'jeu', 'ven', 'sam', 'dim']

const numeroJour = (date: string) => Number(date.slice(8, 10))

/* ---------------------------------------------------------------- formats */

const titreProjet = (id?: string) =>
  id ? (props.entites.find((e) => e.id === id)?.titre ?? id) : undefined

const jourCourt = (iso?: string) =>
  iso
    ? new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString('fr-FR', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
      })
    : '—'

const heure = (e: EvenementCalendrier) =>
  e.journeeEntiere
    ? 'journée'
    : new Date(e.debut).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
</script>

<template>
  <div class="mx-auto max-w-4xl px-8 py-6">
    <div class="mb-4 flex flex-wrap items-center gap-3">
      <h1 class="text-xl font-semibold">Agenda</h1>

      <div class="ml-auto flex rounded-md border border-forte">
        <button
          v-for="v in VUES"
          :key="v.cle"
          class="px-2.5 py-1 text-sm first:rounded-l-md last:rounded-r-md"
          :class="vue === v.cle ? 'bg-actif' : 'hover:bg-survol'"
          @click="vue = v.cle"
        >{{ v.libelle }}</button>
      </div>
    </div>

    <div v-if="vue !== 'liste'" class="mb-4 flex items-center gap-2">
      <button
        class="rounded px-2 py-1 text-sm hover:bg-survol"
        title="Période précédente"
        @click="deplacer(-1)"
      >‹</button>
      <button
        class="rounded px-2 py-1 text-sm hover:bg-survol"
        title="Période suivante"
        @click="deplacer(1)"
      >›</button>
      <span class="text-sm font-medium first-letter:uppercase">{{ periode }}</span>
      <button
        class="ml-2 rounded-md border border-forte px-2 py-0.5 text-xs hover:bg-survol"
        @click="ancre = new Date()"
      >Aujourd'hui</button>
    </div>

    <div v-if="erreurs.length" class="mb-4 rounded-lg border border-alerte-bordure bg-alerte-fond p-3">
      <p v-for="(e, i) in erreurs" :key="i" class="text-xs text-alerte">{{ e }}</p>
      <button
        class="mt-2 rounded-md border border-forte px-2 py-0.5 text-xs hover:bg-survol"
        @click="emit('rafraichir')"
      >Réessayer</button>
    </div>

    <!-- ------------------------------------------------------ liste -->
    <template v-if="vue === 'liste'">
      <p class="mb-5 text-sm text-doux">
        Actions ouvertes et réunions à venir. Ce qui est fait n'y figure pas.
      </p>

      <p v-if="!tranchesVisibles.length" class="text-sm text-doux">
        Rien à l'horizon — aucune action ouverte ni réunion à venir.
      </p>

      <section v-for="g in tranchesVisibles" :key="g.cle" class="mb-5">
        <h2
          class="mb-1.5 text-xs font-semibold uppercase tracking-wide"
          :class="g.cle === 'retard' ? 'text-alerte' : 'text-doux'"
        >
          {{ g.libelle }}
          <span class="ml-1 font-normal tabular-nums text-faible">
            {{ lignesDe(g.cle).length + evenementsDe(g.cle).length }}
          </span>
        </h2>

        <ul
          class="divide-y divide-douce rounded-lg border"
          :class="g.cle === 'retard' ? 'border-alerte-bordure' : 'border-bordure'"
        >
          <li v-for="e in evenementsDe(g.cle)" :key="e.id">
            <div class="flex items-baseline gap-3 px-4 py-2">
              <span class="w-24 shrink-0 text-xs tabular-nums text-doux">{{ heure(e) }}</span>
              <span class="min-w-0 flex-1">
                <span class="block truncate text-sm">{{ e.title }}</span>
                <span v-if="e.lieu" class="block truncate text-xs text-faible">{{ e.lieu }}</span>
              </span>
              <span class="shrink-0 text-xs text-faible">{{ e.calendrier }}</span>
            </div>
          </li>
          <li v-for="l in lignesDe(g.cle)" :key="l.entite.id">
            <button
              class="flex w-full items-baseline gap-3 px-4 py-2 text-left hover:bg-survol"
              @click="emit('choisir', l.entite.id)"
            >
              <span
                class="w-24 shrink-0 text-xs tabular-nums"
                :class="g.cle === 'retard' ? 'text-alerte' : 'text-doux'"
              >{{ jourCourt(l.date) }}</span>
              <span class="min-w-0 flex-1">
                <span class="block truncate text-sm">{{ l.entite.title }}</span>
                <span
                  v-if="!estReunion(l.entite) && titreProjet(l.entite.projet)"
                  class="block truncate text-xs text-faible"
                >{{ titreProjet(l.entite.project) }}</span>
              </span>
              <span class="shrink-0 text-xs text-faible">
                {{ isMeeting(l.entite) ? 'réunion' : l.entite.status }}
              </span>
            </button>
          </li>
        </ul>
      </section>
    </template>

    <!-- ----------------------------------------------------- semaine -->
    <div v-else-if="vue === 'semaine'" class="grid grid-cols-1 gap-2 sm:grid-cols-7">
      <section
        v-for="j in jours"
        :key="j.date"
        class="rounded-lg border p-2"
        :class="j.date === aujourdhui ? 'border-lien' : 'border-bordure'"
      >
        <h2
          class="mb-1.5 text-xs font-semibold uppercase"
          :class="j.date === aujourdhui ? 'text-lien' : 'text-doux'"
        >
          {{ JOURS_SEMAINE[(new Date(`${j.date}T12:00:00`).getDay() + 6) % 7] }}
          {{ numeroJour(j.date) }}
        </h2>

        <p
          v-if="!j.lignes.length && !j.evenements.length"
          class="text-xs text-faible"
        >—</p>

        <p
          v-for="e in j.evenements"
          :key="e.id"
          class="mb-1 truncate rounded bg-survol px-1.5 py-0.5 text-xs"
          :title="`${heure(e)} · ${e.titre}`"
        >{{ heure(e) }} {{ e.title }}</p>

        <button
          v-for="l in j.lignes"
          :key="l.entite.id"
          class="mb-1 block w-full truncate rounded px-1.5 py-0.5 text-left text-xs hover:bg-survol"
          :class="estReunion(l.entite) ? 'text-doux' : ''"
          :title="l.entite.titre"
          @click="emit('choisir', l.entite.id)"
        >{{ isMeeting(l.entite) ? '▪' : '☐' }} {{ l.entite.title }}</button>
      </section>
    </div>

    <!-- -------------------------------------------------------- mois -->
    <div v-else>
      <div class="mb-1 grid grid-cols-7 gap-1">
        <span
          v-for="n in JOURS_SEMAINE"
          :key="n"
          class="px-1 text-xs font-medium uppercase text-doux"
        >{{ n }}</span>
      </div>

      <div class="grid grid-cols-7 gap-1">
        <section
          v-for="j in jours"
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
          >{{ numeroJour(j.date) }}</span>

          <p
            v-for="e in j.evenements.slice(0, 2)"
            :key="e.id"
            class="truncate rounded bg-survol px-1 text-xs"
            :title="`${heure(e)} · ${e.titre}`"
          >{{ e.title }}</p>

          <button
            v-for="l in j.lignes.slice(0, 3)"
            :key="l.entite.id"
            class="block w-full truncate rounded px-1 text-left text-xs hover:bg-survol"
            :title="l.entite.titre"
            @click="emit('choisir', l.entite.id)"
          >{{ isMeeting(l.entite) ? '▪' : '☐' }} {{ l.entite.title }}</button>

          <span
            v-if="j.lignes.length + j.evenements.length > 5"
            class="block px-1 text-xs text-faible"
          >+{{ j.lignes.length + j.evenements.length - 5 }}</span>
        </section>
      </div>
    </div>
  </div>
</template>
