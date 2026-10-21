<script setup lang="ts">
import { computed, ref } from 'vue'
import { decaler, jourIso } from '../domain/agenda'
import { fenetreDepuis, gantt } from '../domain/gantt'
import type { Entity } from '../domain/types'

const props = defineProps<{ entites: Entity[] }>()
const emit = defineEmits<{ choisir: [id: string] }>()

/** Zoom : largeur d'un jour en pixels, et étendue de la fenêtre. */
const ECHELLES = [
  { cle: 'serre', libelle: '1 mois', semaines: 6, largeur: 20 },
  { cle: 'moyen', libelle: '3 mois', semaines: 14, largeur: 10 },
  { cle: 'large', libelle: '6 mois', semaines: 28, largeur: 5 },
] as const

const echelle = ref<(typeof ECHELLES)[number]>(ECHELLES[1])
const ancre = ref(new Date())
const tout = ref(false)

const fenetre = computed(() => fenetreDepuis(ancre.value, echelle.value.semaines))

const diagramme = computed(() =>
  gantt(props.entites, fenetre.value.debut, fenetre.value.nbJours, { tout: tout.value }),
)

const aujourdhui = computed(() => {
  const i = Math.round(
    (new Date(jourIso(new Date())).getTime() -
      new Date(diagramme.value.debut).getTime()) /
      86_400_000,
  )
  return i >= 0 && i < diagramme.value.nbJours ? i : null
})

/** En-tête : un bloc par mois couvert, avec son nombre de jours dans la fenêtre. */
const mois = computed(() => {
  const blocs: { cle: string; libelle: string; jours: number }[] = []
  for (let i = 0; i < diagramme.value.nbJours; i++) {
    const d = decaler(fenetre.value.debut, i)
    const cle = `${d.getFullYear()}-${d.getMonth()}`
    const dernier = blocs.at(-1)
    if (dernier && blocs.at(-1)!.cle === cle) dernier.jours++
    else {
      blocs.push({
        cle,
        libelle: d.toLocaleDateString('fr-FR', { month: 'long', year: '2-digit' }),
        jours: 1,
      })
    }
  }
  return blocs
})

/** Repères de semaine : index des lundis, pour les traits verticaux. */
const lundis = computed(() => {
  const out: number[] = []
  for (let i = 0; i < diagramme.value.nbJours; i++) {
    if (decaler(fenetre.value.debut, i).getDay() === 1) out.push(i)
  }
  return out
})

function deplacer(sens: -1 | 1) {
  const d = new Date(ancre.value)
  d.setDate(d.getDate() + sens * echelle.value.semaines * 7 * 0.5)
  ancre.value = d
}

const largeurTotale = computed(
  () => `${diagramme.value.nbJours * echelle.value.largeur}px`,
)

const dateDe = (i: number) => jourIso(decaler(fenetre.value.debut, i))

const infobulle = (l: (typeof diagramme.value.lignes)[number]) => {
  const e = l.entite as { debut?: string; echeance?: string }
  const bornes = [e.debut, e.echeance].filter(Boolean).join(' → ') || 'sans date'
  return `${l.entite.titre}\n${bornes}`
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
        <button class="rounded px-2 py-1 text-sm hover:bg-survol" @click="deplacer(-1)">‹</button>
        <button class="rounded px-2 py-1 text-sm hover:bg-survol" @click="deplacer(1)">›</button>
        <button
          class="rounded-md border border-forte px-2 py-0.5 text-xs hover:bg-survol"
          @click="ancre = new Date()"
        >Aujourd'hui</button>

        <div class="flex rounded-md border border-forte">
          <button
            v-for="e in ECHELLES"
            :key="e.cle"
            class="px-2.5 py-1 text-sm first:rounded-l-md last:rounded-r-md"
            :class="echelle.cle === e.cle ? 'bg-actif' : 'hover:bg-survol'"
            @click="echelle = e"
          >{{ e.libelle }}</button>
        </div>
      </div>
    </div>

    <p v-if="!diagramme.lignes.length" class="text-sm text-doux">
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
              {{ diagramme.lignes.length }} ligne{{ diagramme.lignes.length > 1 ? 's' : '' }}
            </span>
          </div>
          <div class="flex" :style="{ width: largeurTotale }">
            <div
              v-for="m in mois"
              :key="m.cle"
              class="overflow-hidden border-r border-bordure px-1.5 py-1.5 last:border-r-0"
              :style="{ width: `${m.jours * echelle.largeur}px` }"
            >
              <span class="whitespace-nowrap font-mono text-xs text-doux first-letter:uppercase">
                {{ m.libelle }}
              </span>
            </div>
          </div>
        </div>

        <!-- lignes -->
        <div
          v-for="l in diagramme.lignes"
          :key="l.entite.id"
          class="flex border-b border-douce last:border-b-0 hover:bg-survol"
        >
          <button
            class="w-56 shrink-0 truncate border-r border-bordure px-3 py-1 text-left"
            :class="l.niveau === 1 ? 'pl-6' : ''"
            :title="l.entite.titre"
            @click="emit('choisir', l.entite.id)"
          >
            <span
              class="truncate text-sm"
              :class="[
                l.niveau === 0 ? 'font-medium' : 'text-doux',
                l.termine ? 'line-through opacity-60' : '',
              ]"
            >{{ l.entite.title }}</span>
          </button>

          <!-- piste -->
          <div class="relative py-1" :style="{ width: largeurTotale }">
            <!-- repères de semaine -->
            <span
              v-for="i in lundis"
              :key="`s${i}`"
              class="pointer-events-none absolute inset-y-0 w-px bg-bordure"
              :style="{ left: `${i * echelle.largeur}px` }"
            />
            <!-- aujourd'hui -->
            <span
              v-if="aujourdhui !== null"
              class="pointer-events-none absolute inset-y-0 w-px"
              :style="{
                left: `${aujourdhui * echelle.largeur}px`,
                background: 'var(--viz-serie-1)',
              }"
            />

            <!-- barre -->
            <span
              v-if="l.debutIndex !== null"
              class="absolute top-1/2 h-3 -translate-y-1/2 rounded-sm"
              :class="[
                l.niveau === 0 ? 'h-3.5' : 'h-2.5',
                l.deborde.avant ? 'rounded-l-none' : '',
                l.deborde.apres ? 'rounded-r-none' : '',
              ]"
              :style="{
                left: `${l.debutIndex * echelle.largeur}px`,
                width: `${(l.finIndex - l.debutIndex + 1) * echelle.largeur}px`,
                background: l.termine
                  ? 'var(--viz-piste)'
                  : l.niveau === 0
                    ? 'var(--viz-serie-1)'
                    : 'color-mix(in oklab, var(--viz-serie-1) 45%, var(--th-surface))',
              }"
              :title="infobulle(l)"
            >
              <!-- avancement d'un project, en surimpression -->
              <span
                v-if="l.niveau === 0 && l.avancement !== null"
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
                left: `${l.finIndex * echelle.largeur}px`,
                background: 'var(--viz-serie-1)',
              }"
              :title="infobulle(l)"
            />

            <!-- milestones du project -->
            <span
              v-for="(j, k) in l.jalons"
              :key="k"
              class="absolute top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rotate-45 border"
              :style="{
                left: `${(j.index + 0.5) * echelle.largeur}px`,
                background: j.atteint ? 'var(--th-texte)' : 'var(--th-surface)',
                borderColor: 'var(--th-texte)',
              }"
              :title="`${j.titre}${j.atteint ? ' — atteint' : ''}`"
            />
          </div>
        </div>
      </div>
    </div>

    <p v-if="diagramme.lignes.length" class="mt-3 flex flex-wrap gap-4 text-xs text-doux">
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
