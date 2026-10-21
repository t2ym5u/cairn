<script setup lang="ts">
import { computed } from 'vue'
import { formaterChamp } from '../domain/display'
import { champsEditables, NON_EDITABLES, type ChampEditable } from '../domain/fields'
import type { Entity, EntityType } from '../domain/types'
import Tags from './Tags.vue'

const props = defineProps<{ entity: Entity; entities: Entity[]; tagsConnus: string[] }>()
const emit = defineEmits<{ update: [patch: Record<string, unknown>] }>()

const fields = computed(() => champsEditables(props.entity.type))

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

/** Entités référençables pour un champ donné, triées par title. */
const candidats = (cible: EntityType): Entity[] =>
  props.entities
    .filter((e) => e.type === cible)
    .sort((a, b) => a.title.localeCompare(b.title, 'fr'))

const titreDe = (id: string): string =>
  props.entities.find((e) => e.id === id)?.title ?? id

/** Une valeur vide efface le champ plutôt que d'y écrire une chaîne vide. */
function set(key: string, value: unknown) {
  const clean =
    typeof value === 'string' && !value.trim() ? undefined : value
  emit('update', { [key]: clean })
}

function ajouterReference(field: ChampEditable, id: string) {
  if (!id) return
  const actuelles = list(field.key)
  if (!actuelles.includes(id)) set(field.key, [...actuelles, id])
}

const retirerReference = (field: ChampEditable, id: string) =>
  set(field.key, list(field.key).filter((x) => x !== id))

/** Champs présents sur l'entité qu'aucun contrôle ne sait éditer. */
const lectureSeule = computed(() =>
  [...NON_EDITABLES]
    .filter((key) => read(key) !== undefined && read(key) !== null)
    .map((key) => ({ key, rows: formaterChamp(read(key)) }))
    .filter((c) => c.rows.length > 0),
)

const classeChamp =
  'w-full rounded border border-transparent bg-transparent px-1 py-0.5 text-sm outline-none ' +
  'hover:border-forte focus:border-focus'
</script>

<template>
  <dl
    class="mb-6 grid grid-cols-[8rem_1fr] items-baseline gap-x-3 gap-y-1 rounded-lg border border-bordure p-4"
  >
    <template v-for="c in fields" :key="c.key">
      <dt class="py-0.5 text-sm text-doux">{{ c.label }}</dt>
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
          <option v-for="o in c.options" :key="o" :value="o">{{ o }}</option>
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

        <div v-else-if="c.controle === 'references'" class="flex flex-wrap items-center gap-1">
          <span
            v-for="id in list(c.key)"
            :key="id"
            class="inline-flex items-center gap-1 rounded bg-survol px-1.5 py-0.5 text-xs"
          >
            {{ titreDe(id) }}
            <button
              class="text-faible hover:text-texte"
              @click="retirerReference(c, id)"
            >✕</button>
          </span>
          <select
            class="rounded border border-transparent bg-transparent py-0.5 text-xs outline-none hover:border-forte"
            value=""
            @change="
              ajouterReference(c, ($event.target as HTMLSelectElement).value);
              ($event.target as HTMLSelectElement).value = ''
            "
          >
            <option value="">+ ajouter</option>
            <option
              v-for="e in candidats(c.cible!).filter((x) => !list(c.key).includes(x.id))"
              :key="e.id"
              :value="e.id"
            >{{ e.title }}</option>
          </select>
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
      <dt class="py-0.5 text-sm text-doux">{{ c.key }}</dt>
      <dd class="min-w-0">
        <ul class="space-y-0.5">
          <li v-for="(l, i) in c.rows" :key="i" class="flex items-baseline gap-1.5 text-sm">
            <span
              v-if="l.reached !== undefined"
              class="shrink-0 text-xs"
              :class="l.reached ? 'text-succes' : 'text-faible'"
            >{{ l.reached ? '☑' : '☐' }}</span>
            <span :class="l.reached ? 'text-doux line-through' : ''">{{ l.text }}</span>
          </li>
        </ul>
        <p class="px-1 text-xs text-faible">modifiable dans l'éditeur Markdown</p>
      </dd>
    </template>
  </dl>
</template>
