<script setup lang="ts">
import { computed } from 'vue'
import { formaterChamp } from '../domain/affichage'
import { champsEditables, NON_EDITABLES, type ChampEditable } from '../domain/champs'
import type { Entity, EntityType } from '../domain/types'
import Tags from './Tags.vue'

const props = defineProps<{ entite: Entity; entites: Entity[]; tagsConnus: string[] }>()
const emit = defineEmits<{ maj: [patch: Record<string, unknown>] }>()

const champs = computed(() => champsEditables(props.entite.type))

const lire = (cle: string): unknown =>
  (props.entite as unknown as Record<string, unknown>)[cle]

const texte = (cle: string): string => {
  const v = lire(cle)
  return v === undefined || v === null ? '' : String(v)
}

const liste = (cle: string): string[] => {
  const v = lire(cle)
  return Array.isArray(v) ? v.map(String) : []
}

/** Entités référençables pour un champ donné, triées par title. */
const candidats = (cible: EntityType): Entity[] =>
  props.entites
    .filter((e) => e.type === cible)
    .sort((a, b) => a.title.localeCompare(b.title, 'fr'))

const titreDe = (id: string): string =>
  props.entites.find((e) => e.id === id)?.title ?? id

/** Une valeur vide efface le champ plutôt que d'y écrire une chaîne vide. */
function poser(cle: string, valeur: unknown) {
  const propre =
    typeof valeur === 'string' && !valeur.trim() ? undefined : valeur
  emit('maj', { [cle]: propre })
}

function ajouterReference(champ: ChampEditable, id: string) {
  if (!id) return
  const actuelles = liste(champ.cle)
  if (!actuelles.includes(id)) poser(champ.cle, [...actuelles, id])
}

const retirerReference = (champ: ChampEditable, id: string) =>
  poser(champ.cle, liste(champ.cle).filter((x) => x !== id))

/** Champs présents sur l'entité qu'aucun contrôle ne sait éditer. */
const lectureSeule = computed(() =>
  [...NON_EDITABLES]
    .filter((cle) => lire(cle) !== undefined && lire(cle) !== null)
    .map((cle) => ({ cle, lignes: formaterChamp(lire(cle)) }))
    .filter((c) => c.lignes.length > 0),
)

const classeChamp =
  'w-full rounded border border-transparent bg-transparent px-1 py-0.5 text-sm outline-none ' +
  'hover:border-forte focus:border-focus'
</script>

<template>
  <dl
    class="mb-6 grid grid-cols-[8rem_1fr] items-baseline gap-x-3 gap-y-1 rounded-lg border border-bordure p-4"
  >
    <template v-for="c in champs" :key="c.cle">
      <dt class="py-0.5 text-sm text-doux">{{ c.libelle }}</dt>
      <dd class="min-w-0">
        <span v-if="c.controle === 'lecture'" class="px-1 text-sm text-doux">
          {{ texte(c.cle) || '—' }}
        </span>

        <Tags
          v-else-if="c.controle === 'tags'"
          :valeur="liste(c.cle)"
          :connus="tagsConnus"
          @maj="poser(c.cle, $event.length ? $event : undefined)"
        />

        <select
          v-else-if="c.controle === 'select'"
          :value="texte(c.cle)"
          :class="classeChamp"
          @change="poser(c.cle, ($event.target as HTMLSelectElement).value)"
        >
          <option value="">—</option>
          <option v-for="o in c.options" :key="o" :value="o">{{ o }}</option>
        </select>

        <input
          v-else-if="c.controle === 'date'"
          type="date"
          :value="texte(c.cle).slice(0, 10)"
          :class="classeChamp"
          @change="poser(c.cle, ($event.target as HTMLInputElement).value)"
        />

        <select
          v-else-if="c.controle === 'reference'"
          :value="texte(c.cle)"
          :class="classeChamp"
          @change="poser(c.cle, ($event.target as HTMLSelectElement).value)"
        >
          <option value="">—</option>
          <option v-for="e in candidats(c.cible!)" :key="e.id" :value="e.id">
            {{ e.title }}
          </option>
        </select>

        <div v-else-if="c.controle === 'references'" class="flex flex-wrap items-center gap-1">
          <span
            v-for="id in liste(c.cle)"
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
              v-for="e in candidats(c.cible!).filter((x) => !liste(c.cle).includes(x.id))"
              :key="e.id"
              :value="e.id"
            >{{ e.title }}</option>
          </select>
        </div>

        <input
          v-else
          type="text"
          :value="texte(c.cle)"
          :class="classeChamp"
          placeholder="—"
          @change="poser(c.cle, ($event.target as HTMLInputElement).value)"
        />
      </dd>
    </template>

    <template v-for="c in lectureSeule" :key="c.cle">
      <dt class="py-0.5 text-sm text-doux">{{ c.cle }}</dt>
      <dd class="min-w-0">
        <ul class="space-y-0.5">
          <li v-for="(l, i) in c.lignes" :key="i" class="flex items-baseline gap-1.5 text-sm">
            <span
              v-if="l.reached !== undefined"
              class="shrink-0 text-xs"
              :class="l.reached ? 'text-succes' : 'text-faible'"
            >{{ l.reached ? '☑' : '☐' }}</span>
            <span :class="l.reached ? 'text-doux line-through' : ''">{{ l.texte }}</span>
          </li>
        </ul>
        <p class="px-1 text-xs text-faible">modifiable dans l'éditeur Markdown</p>
      </dd>
    </template>
  </dl>
</template>
