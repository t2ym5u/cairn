<script setup lang="ts">
import { computed, ref } from 'vue'
import { decaler, jourIso } from '../domain/agenda'
import { fenetreDepuis, gantt } from '../domain/gantt'
import type { Entity } from '../domain/types'

const props = defineProps<{ entities: Entity[] }>()
const emit = defineEmits<{ choose: [id: string] }>()

/** Zoom : largeur d'un jour en pixels, et étendue de la fenêtre. */
const ECHELLES = [
  { key: 'serre', label: '1 mois', weeks: 6, width: 20 },
  { key: 'moyen', label: '3 mois', weeks: 14, width: 10 },
  { key: 'large', label: '6 mois', weeks: 28, width: 5 },
] as const

const echelle = ref<(typeof ECHELLES)[number]>(ECHELLES[1])
const anchor = ref(new Date())
const tout = ref(false)

const fenetre = computed(() => fenetreDepuis(anchor.value, echelle.value.weeks))

const diagramme = computed(() =>
  gantt(props.entities, fenetre.value.start, fenetre.value.nbJours, { tout: tout.value }),
)

const aujourdhui = computed(() => {
  const i = Math.round(
    (new Date(jourIso(new Date())).getTime() -
      new Date(diagramme.value.start).getTime()) /
      86_400_000,
  )
  return i >= 0 && i < diagramme.value.nbJours ? i : null
})

/** En-tête : un bloc par mois couvert, avec son nombre de jours dans la fenêtre. */
const months = computed(() => {
  const blocks: { key: string; label: string; days: number }[] = []
  for (let i = 0; i < diagramme.value.nbJours; i++) {
    const d = decaler(fenetre.value.start, i)
    const key = `${d.getFullYear()}-${d.getMonth()}`
    const dernier = blocks.at(-1)
    if (dernier && blocks.at(-1)!.key === key) dernier.days++
    else {
      blocks.push({
        key,
        label: d.toLocaleDateString('fr-FR', { month: 'long', year: '2-digit' }),
        days: 1,
      })
    }
  }
  return blocks
})

/** Repères de semaine : index des lundis, pour les traits verticaux. */
const lundis = computed(() => {
  const out: number[] = []
  for (let i = 0; i < diagramme.value.nbJours; i++) {
    if (decaler(fenetre.value.start, i).getDay() === 1) out.push(i)
  }
  return out
})

function move(sens: -1 | 1) {
  const d = new Date(anchor.value)
  d.setDate(d.getDate() + sens * echelle.value.weeks * 7 * 0.5)
  anchor.value = d
}

const largeurTotale = computed(
  () => `${diagramme.value.nbJours * echelle.value.width}px`,
)

const dateDe = (i: number) => jourIso(decaler(fenetre.value.start, i))

const infobulle = (l: (typeof diagramme.value.rows)[number]) => {
  const e = l.entity as { start?: string; due?: string }
  const bornes = [e.start, e.due].filter(Boolean).join(' → ') || 'sans date'
  return `${l.entity.title}\n${bornes}`
}
</script>

<template>
  <div class="px-6 py-6">
    <div class="mb-4 flex flex-wrap items-center gap-3">
      <h1 class="text-xl font-semibold">Gantt</h1>

      <label class="flex items-center gap-1.5 text-xs text-doux">
        <input type="checkbox" v-model="tout" />
        projets clos
      </label>

      <div class="ml-auto flex items-center gap-2">
        <button class="rounded px-2 py-1 text-sm hover:bg-survol" @click="move(-1)">‹</button>
        <button class="rounded px-2 py-1 text-sm hover:bg-survol" @click="move(1)">›</button>
        <button
          class="rounded-md border border-forte px-2 py-0.5 text-xs hover:bg-survol"
          @click="anchor = new Date()"
        >Aujourd'hui</button>

        <div class="flex rounded-md border border-forte">
          <button
            v-for="e in ECHELLES"
            :key="e.key"
            class="px-2.5 py-1 text-sm first:rounded-l-md last:rounded-r-md"
            :class="echelle.key === e.key ? 'bg-actif' : 'hover:bg-survol'"
            @click="echelle = e"
          >{{ e.label }}</button>
        </div>
      </div>
    </div>

    <p v-if="!diagramme.rows.length" class="text-sm text-doux">
      Rien à afficher sur cette période. Un project n'apparaît ici qu'avec une date
      de <strong>début</strong> ou d'échéance — les deux donnent une barre, l'une
      seule donne un jalon.
    </p>

    <div v-else class="overflow-x-auto rounded-lg border border-bordure">
      <div class="min-w-max">
        <!-- en-tête des mois -->
        <div class="flex border-b border-bordure bg-surface">
          <div class="w-56 shrink-0 border-r border-bordure px-3 py-1.5">
            <span class="font-mono text-xs text-faible">
              {{ diagramme.rows.length }} ligne{{ diagramme.rows.length > 1 ? 's' : '' }}
            </span>
          </div>
          <div class="flex" :style="{ width: largeurTotale }">
            <div
              v-for="m in months"
              :key="m.key"
              class="overflow-hidden border-r border-bordure px-1.5 py-1.5 last:border-r-0"
              :style="{ width: `${m.days * echelle.width}px` }"
            >
              <span class="whitespace-nowrap font-mono text-xs text-doux first-letter:uppercase">
                {{ m.label }}
              </span>
            </div>
          </div>
        </div>

        <!-- lignes -->
        <div
          v-for="l in diagramme.rows"
          :key="l.entity.id"
          class="flex border-b border-douce last:border-b-0 hover:bg-survol"
        >
          <button
            class="w-56 shrink-0 truncate border-r border-bordure px-3 py-1 text-left"
            :class="l.level === 1 ? 'pl-6' : ''"
            :title="l.entity.title"
            @click="emit('choose', l.entity.id)"
          >
            <span
              class="truncate text-sm"
              :class="[
                l.level === 0 ? 'font-medium' : 'text-doux',
                l.finished ? 'line-through opacity-60' : '',
              ]"
            >{{ l.entity.title }}</span>
          </button>

          <!-- piste -->
          <div class="relative py-1" :style="{ width: largeurTotale }">
            <!-- repères de semaine -->
            <span
              v-for="i in lundis"
              :key="`s${i}`"
              class="pointer-events-none absolute inset-y-0 w-px bg-bordure"
              :style="{ left: `${i * echelle.width}px` }"
            />
            <!-- aujourd'hui -->
            <span
              v-if="aujourdhui !== null"
              class="pointer-events-none absolute inset-y-0 w-px"
              :style="{
                left: `${aujourdhui * echelle.width}px`,
                background: 'var(--viz-serie-1)',
              }"
            />

            <!-- barre -->
            <span
              v-if="l.debutIndex !== null"
              class="absolute top-1/2 h-3 -translate-y-1/2 rounded-sm"
              :class="[
                l.level === 0 ? 'h-3.5' : 'h-2.5',
                l.deborde.before ? 'rounded-l-none' : '',
                l.deborde.after ? 'rounded-r-none' : '',
              ]"
              :style="{
                left: `${l.debutIndex * echelle.width}px`,
                width: `${(l.finIndex - l.debutIndex + 1) * echelle.width}px`,
                background: l.finished
                  ? 'var(--viz-piste)'
                  : l.level === 0
                    ? 'var(--viz-serie-1)'
                    : 'color-mix(in oklab, var(--viz-serie-1) 45%, var(--th-surface))',
              }"
              :title="infobulle(l)"
            >
              <!-- avancement d'un project, en surimpression -->
              <span
                v-if="l.level === 0 && l.avancement !== null"
                class="block h-full rounded-sm"
                :style="{
                  width: `${l.avancement * 100}%`,
                  background: 'color-mix(in oklab, var(--th-texte) 35%, transparent)',
                }"
              />
            </span>

            <!-- jalon seul : pas de début connu -->
            <span
              v-else
              class="absolute top-1/2 h-2.5 w-2.5 -translate-y-1/2 rotate-45 rounded-[1px]"
              :style="{
                left: `${l.finIndex * echelle.width}px`,
                background: 'var(--viz-serie-1)',
              }"
              :title="infobulle(l)"
            />

            <!-- milestones du project -->
            <span
              v-for="(j, k) in l.milestones"
              :key="k"
              class="absolute top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rotate-45 border"
              :style="{
                left: `${(j.index + 0.5) * echelle.width}px`,
                background: j.reached ? 'var(--th-texte)' : 'var(--th-surface)',
                borderColor: 'var(--th-texte)',
              }"
              :title="`${j.title}${j.reached ? ' — reached' : ''}`"
            />
          </div>
        </div>
      </div>
    </div>

    <p v-if="diagramme.rows.length" class="mt-3 flex flex-wrap gap-4 text-xs text-doux">
      <span class="flex items-center gap-1.5">
        <span class="h-2.5 w-5 rounded-sm" :style="{ background: 'var(--viz-serie-1)' }" />
        project
      </span>
      <span class="flex items-center gap-1.5">
        <span
          class="h-2 w-5 rounded-sm"
          :style="{ background: 'color-mix(in oklab, var(--viz-serie-1) 45%, var(--th-surface))' }"
        />
        action
      </span>
      <span class="flex items-center gap-1.5">
        <span
          class="h-2 w-2 rotate-45 border"
          :style="{ background: 'var(--th-texte)', borderColor: 'var(--th-texte)' }"
        />
        jalon reached
      </span>
      <span class="flex items-center gap-1.5">
        <span class="h-3 w-px" :style="{ background: 'var(--viz-serie-1)' }" />
        aujourd'hui
      </span>
      <span class="flex items-center gap-1.5">
        <span class="font-mono">{{ dateDe(0) }} → {{ dateDe(diagramme.nbJours - 1) }}</span>
      </span>
    </p>
  </div>
</template>
