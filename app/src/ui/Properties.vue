<script setup lang="ts">
import { computed, ref } from 'vue'
import { formatField } from '../domain/display'
import {
  addMilestone,
  editableFields,
  updateMilestone,
  cleanMilestones,
  NOT_EDITABLE,
  removeMilestone,
  sortMilestones,
  type EditableField,
} from '../domain/fields'
import type { Entity, EntityType, Milestone } from '../domain/types'
import Tags from './Tags.vue'
import { useT } from './i18n-context'

const t = useT()

const props = defineProps<{ entity: Entity; entities: Entity[]; tagsConnus: string[] }>()
const emit = defineEmits<{ update: [patch: Record<string, unknown>] }>()

const fields = computed(() => editableFields(props.entity.type))

const read = (key: string): unknown =>
  (props.entity as unknown as Record<string, unknown>)[key]

const text = (key: string): string => {
  const v = read(key)
  return v === undefined || v === null ? '' : String(v)
}

const list = (key: string): string[] => {
  const v = read(key)
  return Array.isArray(v) ? v.map(String) : []
}

/** Entities referenceable for a given field, sorted by title. */
const candidats = (cible: EntityType): Entity[] =>
  props.entities
    .filter((e) => e.type === cible)
    .sort((a, b) => a.title.localeCompare(b.title, 'fr'))

const headingOf = (id: string): string =>
  props.entities.find((e) => e.id === id)?.title ?? id

/** An empty value clears the field rather than writing an empty string. */
function set(key: string, value: unknown) {
  const clean = typeof value === 'string' && !value.trim() ? undefined : value
  emit('update', { [key]: clean })
}

function ajouterReference(field: EditableField, id: string) {
  if (!id) return
  const actuelles = list(field.key)
  if (!actuelles.includes(id)) set(field.key, [...actuelles, id])
}

const retirerReference = (field: EditableField, id: string) =>
  set(
    field.key,
    list(field.key).filter((x) => x !== id),
  )

/* ----------------------------------------------------------------- jalons */

const jalons = computed<Milestone[]>(() => {
  const v = read('milestones')
  return Array.isArray(v) ? (v as Milestone[]) : []
})

/**
 * Writes the milestones back.
 *
 * Untitled rows are dropped and the list is re-sorted by due date, so what the
 * note stores matches what the Gantt chart draws. An empty list clears the
 * field rather than writing `jalons: []`.
 */
function ecrireJalons(suivants: Milestone[]) {
  const propres = sortMilestones(cleanMilestones(suivants))
  emit('update', { milestones: propres.length ? propres : undefined })
}

/** Kept local: re-sorting on every keystroke would move the row being typed. */
const brouillonJalons = ref<Milestone[] | null>(null)
const lignesJalons = computed(() => brouillonJalons.value ?? jalons.value)

function saisirJalon(i: number, patch: Partial<Milestone>) {
  brouillonJalons.value = updateMilestone(lignesJalons.value, i, patch)
}

/*
 * Chaque geste du gabarit a son nom.
 *
 * Deux instructions dans un `@change` ne survivent pas au formatage — Prettier
 * les répartit sur deux lignes et Vue n'accepte plus l'expression. Les nommer
 * règle le problème et dit mieux ce que fait le contrôle.
 */
function basculerJalon(i: number, e: Event) {
  saisirJalon(i, { reached: (e.target as HTMLInputElement).checked })
  validerJalons()
}

function saisirEcheance(i: number, e: Event) {
  saisirJalon(i, { due: (e.target as HTMLInputElement).value || undefined })
  validerJalons()
}

function supprimerJalon(i: number) {
  brouillonJalons.value = null
  ecrireJalons(removeMilestone(jalons.value, i))
}

/** Le `<select>` d'ajout se remet à vide : il choisit, il n'affiche pas. */
function ajouterPuisVider(field: EditableField, e: Event) {
  const select = e.target as HTMLSelectElement
  ajouterReference(field, select.value)
  select.value = ''
}

function validerJalons() {
  if (!brouillonJalons.value) return
  ecrireJalons(brouillonJalons.value)
  brouillonJalons.value = null
}

/** Fields present on the entity that no control knows how to edit. */
const lectureSeule = computed(() =>
  [...NOT_EDITABLE]
    .filter((key) => read(key) !== undefined && read(key) !== null)
    .map((key) => ({ key, rows: formatField(read(key), t) }))
    .filter((c) => c.rows.length > 0),
)

/** The only remaining read-only field; its code name must not reach the UI. */
const LIBELLE_LECTURE: Record<string, string> = { summary: 'Compte rendu' }

const classeChamp =
  'w-full rounded border border-transparent bg-transparent px-1 py-0.5 text-sm outline-none ' +
  'hover:border-forte focus:border-focus'
</script>

<template>
  <dl
    class="mb-6 grid grid-cols-[8rem_1fr] items-baseline gap-x-3 gap-y-1 rounded-lg border border-bordure p-4"
  >
    <template v-for="c in fields" :key="c.key">
      <dt class="py-0.5 text-sm text-doux">{{ t(c.label) }}</dt>
      <dd class="min-w-0">
        <span v-if="c.controle === 'lecture'" class="px-1 text-sm text-doux">
          {{ text(c.key) || '—' }}
        </span>

        <Tags
          v-else-if="c.controle === 'tags'"
          :value="list(c.key)"
          :connus="tagsConnus"
          @update="set(c.key, $event.length ? $event : undefined)"
        />

        <select
          v-else-if="c.controle === 'select'"
          :value="text(c.key)"
          :class="classeChamp"
          @change="set(c.key, ($event.target as HTMLSelectElement).value)"
        >
          <option value="">—</option>
          <option v-for="o in c.options" :key="o" :value="o">
            {{ c.optionsPrefixe ? t(`${c.optionsPrefixe}.${o}`) : o }}
          </option>
        </select>

        <input
          v-else-if="c.controle === 'date'"
          type="date"
          :value="text(c.key).slice(0, 10)"
          :class="classeChamp"
          @change="set(c.key, ($event.target as HTMLInputElement).value)"
        />

        <select
          v-else-if="c.controle === 'reference'"
          :value="text(c.key)"
          :class="classeChamp"
          @change="set(c.key, ($event.target as HTMLSelectElement).value)"
        >
          <option value="">—</option>
          <option v-for="e in candidats(c.cible!)" :key="e.id" :value="e.id">
            {{ e.title }}
          </option>
        </select>

        <div
          v-else-if="c.controle === 'references'"
          class="flex flex-wrap items-center gap-1"
        >
          <span
            v-for="id in list(c.key)"
            :key="id"
            class="inline-flex items-center gap-1 rounded bg-survol px-1.5 py-0.5 text-xs"
          >
            {{ headingOf(id) }}
            <button class="text-faible hover:text-texte" @click="retirerReference(c, id)">
              ✕
            </button>
          </span>
          <select
            class="rounded border border-transparent bg-transparent py-0.5 text-xs outline-none hover:border-forte"
            value=""
            @change="ajouterPuisVider(c, $event)"
          >
            <option value="">{{ t('properties.ajouter') }}</option>
            <option
              v-for="e in candidats(c.cible!).filter((x) => !list(c.key).includes(x.id))"
              :key="e.id"
              :value="e.id"
            >
              {{ e.title }}
            </option>
          </select>
        </div>

        <div v-else-if="c.controle === 'jalons'" class="py-0.5">
          <ul v-if="lignesJalons.length" class="mb-1 space-y-1">
            <li v-for="(j, i) in lignesJalons" :key="i" class="flex items-center gap-1.5">
              <input
                type="checkbox"
                class="shrink-0"
                :checked="j.reached"
                :title="t(j.reached ? 'properties.franchi' : 'properties.aFranchir')"
                @change="basculerJalon(i, $event)"
              />
              <input
                type="text"
                :value="j.title"
                :placeholder="t('properties.intituleDuJalon')"
                :class="`${classeChamp} min-w-0 flex-1`"
                :style="j.reached ? 'text-decoration: line-through' : ''"
                @input="
                  saisirJalon(i, { title: ($event.target as HTMLInputElement).value })
                "
                @change="validerJalons"
              />
              <input
                type="date"
                :value="j.due ?? ''"
                :class="`${classeChamp} w-32 shrink-0`"
                @change="saisirEcheance(i, $event)"
              />
              <button
                class="shrink-0 rounded px-1 py-0.5 text-xs text-faible hover:bg-erreur-fond hover:text-erreur"
                :title="t('properties.retirerCeJalon')"
                @click="supprimerJalon(i)"
              >
                ✕
              </button>
            </li>
          </ul>
          <button
            class="rounded px-1 py-0.5 text-xs text-doux hover:bg-survol"
            @click="brouillonJalons = addMilestone(lignesJalons)"
          >
            {{ t('properties.jalon') }}
          </button>
        </div>

        <input
          v-else
          type="text"
          :value="text(c.key)"
          :class="classeChamp"
          placeholder="—"
          @change="set(c.key, ($event.target as HTMLInputElement).value)"
        />
      </dd>
    </template>

    <template v-for="c in lectureSeule" :key="c.key">
      <dt class="py-0.5 text-sm text-doux">{{ LIBELLE_LECTURE[c.key] ?? c.key }}</dt>
      <dd class="min-w-0">
        <ul class="space-y-0.5">
          <li
            v-for="(l, i) in c.rows"
            :key="i"
            class="flex items-baseline gap-1.5 text-sm"
          >
            <span
              v-if="l.reached !== undefined"
              class="shrink-0 text-xs"
              :class="l.reached ? 'text-succes' : 'text-faible'"
              >{{ l.reached ? '☑' : '☐' }}</span
            >
            <span :class="l.reached ? 'text-doux line-through' : ''">{{ l.text }}</span>
          </li>
        </ul>
        <p class="px-1 text-xs text-faible">
          {{ t('properties.modifiableDansLEditeurMarkdown') }}
        </p>
      </dd>
    </template>
  </dl>
</template>
