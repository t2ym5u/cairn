<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  addBookmark,
  readBookmarks,
  removeBookmark,
  renameBookmark,
  setBookmark,
  type Bookmarks,
} from '../domain/bookmarks'
import { formatField } from '../domain/display'
import {
  addMilestone,
  addVariable,
  arrangeFields,
  missingFields,
  updateMilestone,
  cleanMilestones,
  NOT_EDITABLE,
  parseVariableValue,
  removeMilestone,
  removeVariable,
  renameVariable,
  setVariable,
  showVariableValue,
  sortMilestones,
  type EditableField,
  type Variables,
} from '../domain/fields'
import type { Entity, EntityType, Milestone } from '../domain/types'
import Tags from './Tags.vue'
import { useT } from './i18n-context'

const t = useT()

const props = defineProps<{ entity: Entity; entities: Entity[]; knownTags: string[] }>()
const emit = defineEmits<{ update: [patch: Record<string, unknown>] }>()

const entityRecord = computed(
  () => props.entity as unknown as { type: EntityType } & Record<string, unknown>,
)

/**
 * The structural fields first, then whatever holds something; the other empty
 * fields wait behind a button. Unfolded, they stay unfolded for this note.
 */
const arranged = computed(() => arrangeFields(entityRecord.value))
const unfolded = ref(false)
const fields = computed(() =>
  unfolded.value
    ? [...arranged.value.shown, ...arranged.value.folded]
    : arranged.value.shown,
)

/** What the note lacks: shown where it is fixed, not only where it is counted. */
const missing = computed(() => new Set(missingFields(entityRecord.value)))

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
const candidates = (target: EntityType): Entity[] =>
  props.entities
    .filter((e) => e.type === target)
    .sort((a, b) => a.title.localeCompare(b.title, 'fr'))

const headingOf = (id: string): string =>
  props.entities.find((e) => e.id === id)?.title ?? id

/** An empty value clears the field rather than writing an empty string. */
function set(key: string, value: unknown) {
  const clean = typeof value === 'string' && !value.trim() ? undefined : value
  emit('update', { [key]: clean })
}

function addReference(field: EditableField, id: string) {
  if (!id) return
  const actuelles = list(field.key)
  if (!actuelles.includes(id)) set(field.key, [...actuelles, id])
}

const removeReference = (field: EditableField, id: string) =>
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
function writeMilestones(suivants: Milestone[]) {
  const ownFields = sortMilestones(cleanMilestones(suivants))
  emit('update', { milestones: ownFields.length ? ownFields : undefined })
}

/** Kept local: re-sorting on every keystroke would move the row being typed. */
const milestoneDraft = ref<Milestone[] | null>(null)
const milestoneRows = computed(() => milestoneDraft.value ?? jalons.value)

function enterMilestone(i: number, patch: Partial<Milestone>) {
  milestoneDraft.value = updateMilestone(milestoneRows.value, i, patch)
}

/*
 * Every gesture in the template has its name.
 *
 * Two statements in a `@change` do not survive formatting — the formatter
 * splits them over two lines and Vue no longer accepts the expression. Naming
 * them settles that, and says what the control does better.
 */
function toggleMilestone(i: number, e: Event) {
  enterMilestone(i, { reached: (e.target as HTMLInputElement).checked })
  commitMilestones()
}

function enterDue(i: number, e: Event) {
  enterMilestone(i, { due: (e.target as HTMLInputElement).value || undefined })
  commitMilestones()
}

function deleteMilestone(i: number) {
  milestoneDraft.value = null
  writeMilestones(removeMilestone(jalons.value, i))
}

/** The add `<select>` resets to empty: it chooses, it does not display. */
function addThenClear(field: EditableField, e: Event) {
  const select = e.target as HTMLSelectElement
  addReference(field, select.value)
  select.value = ''
}

function commitMilestones() {
  if (!milestoneDraft.value) return
  writeMilestones(milestoneDraft.value)
  milestoneDraft.value = null
}

/* ------------------------------------------------------------- variables */

const variables = computed<Variables>(() => {
  const v = read('variables')
  return typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Variables) : {}
})

/** An emptied list clears the field rather than writing `variables: {}`. */
const writeVariables = (suivantes: Variables) =>
  emit('update', {
    variables: Object.keys(suivantes).length ? suivantes : undefined,
  })

/**
 * Renames a row, or puts the typed name back.
 *
 * `renameVariable` refuses an invalid or already-taken name by returning the
 * same object. Showing the refusal by restoring the old name is what keeps a
 * value from disappearing under a name one cannot read in the code.
 */
function enterVariableName(from: string, e: Event) {
  const input = e.target as HTMLInputElement
  const suivantes = renameVariable(variables.value, from, input.value)
  if (suivantes === variables.value) input.value = from
  else writeVariables(suivantes)
}

const enterVariableValue = (name: string, e: Event) =>
  writeVariables(
    setVariable(
      variables.value,
      name,
      parseVariableValue((e.target as HTMLInputElement).value),
    ),
  )

/* ----------------------------------------------------------------- liens */

const bookmarks = computed<Bookmarks>(() => readBookmarks(read('bookmarks')) ?? {})

/** An emptied list clears the field rather than writing `liens: {}`. */
const writeBookmarks = (suivants: Bookmarks) =>
  emit('update', { bookmarks: Object.keys(suivants).length ? suivants : undefined })

/** Same refusal as a variable's name: the typed label is put back. */
function enterBookmarkLabel(from: string, e: Event) {
  const input = e.target as HTMLInputElement
  const suivants = renameBookmark(bookmarks.value, from, input.value)
  if (suivants === bookmarks.value) input.value = from
  else writeBookmarks(suivants)
}

const enterBookmarkTarget = (label: string, e: Event) =>
  writeBookmarks(
    setBookmark(bookmarks.value, label, (e.target as HTMLInputElement).value),
  )

/** Fields present on the entity that no control knows how to edit. */
const readOnly = computed(() =>
  [...NOT_EDITABLE]
    .filter((key) => read(key) !== undefined && read(key) !== null)
    .map((key) => ({ key, rows: formatField(read(key), t) }))
    .filter((c) => c.rows.length > 0),
)

/** The only remaining read-only field; its code name must not reach the UI. */
const READING_LABEL: Record<string, string> = { summary: 'Compte rendu' }

/**
 * A control's look, without its width.
 *
 * The width used to be part of it, as `w-full`, and the rows that set their
 * own — `w-32 shrink-0` for a date, `flex-1` for a title — lost to it: both
 * utilities set `width`, the stylesheet's order picked `w-full`, and the
 * fixed-width input of a row took the whole line. A milestone's title, a
 * variable's value and a link's address were ten pixels wide, so the rows
 * showed a date, a name, a label — and nothing beside it.
 */
const controlClass =
  'rounded border border-transparent bg-transparent px-1 py-0.5 text-sm outline-none ' +
  'hover:border-forte focus:border-focus'
/** A control alone on its line. */
const fieldClass = `${controlClass} w-full`
</script>

<template>
  <dl
    class="mb-6 grid grid-cols-[8rem_1fr] items-baseline gap-x-3 gap-y-1 rounded-lg border border-bordure p-4"
  >
    <template v-for="c in fields" :key="c.key">
      <dt
        class="py-0.5 text-sm"
        :class="missing.has(c.key) ? 'font-medium text-alerte' : 'text-doux'"
      >
        {{ t(c.label) }}
      </dt>
      <dd
        class="min-w-0"
        :class="
          missing.has(c.key)
            ? 'rounded border border-dashed border-alerte-bordure bg-alerte-fond'
            : ''
        "
        :title="missing.has(c.key) ? t('properties.toFill') : undefined"
      >
        <span v-if="c.controle === 'lecture'" class="px-1 text-sm text-doux">
          {{ text(c.key) || '—' }}
        </span>

        <Tags
          v-else-if="c.controle === 'tags'"
          :value="list(c.key)"
          :connus="knownTags"
          @update="set(c.key, $event.length ? $event : undefined)"
        />

        <select
          v-else-if="c.controle === 'select'"
          :value="text(c.key)"
          :class="fieldClass"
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
          :class="fieldClass"
          @change="set(c.key, ($event.target as HTMLInputElement).value)"
        >

        <select
          v-else-if="c.controle === 'reference'"
          :value="text(c.key)"
          :class="fieldClass"
          @change="set(c.key, ($event.target as HTMLSelectElement).value)"
        >
          <option value="">—</option>
          <option v-for="e in candidates(c.target!)" :key="e.id" :value="e.id">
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
            <button
              type="button"
              class="text-faible hover:text-texte"
              @click="removeReference(c, id)"
            >
              ✕
            </button>
          </span>
          <select
            class="rounded border border-transparent bg-transparent py-0.5 text-xs outline-none hover:border-forte"
            value=""
            @change="addThenClear(c, $event)"
          >
            <option value="">{{ t('properties.add') }}</option>
            <option
              v-for="e in candidates(c.target!).filter(
                (x) => !list(c.key).includes(x.id),
              )"
              :key="e.id"
              :value="e.id"
            >
              {{ e.title }}
            </option>
          </select>
        </div>

        <div v-else-if="c.controle === 'jalons'" class="py-0.5">
          <ul v-if="milestoneRows.length" class="mb-1 space-y-1">
            <li
              v-for="(j, i) in milestoneRows"
              :key="i"
              class="flex items-center gap-1.5"
            >
              <input
                type="checkbox"
                class="shrink-0"
                :checked="j.reached"
                :title="t(j.reached ? 'properties.reached' : 'properties.notReached')"
                @change="toggleMilestone(i, $event)"
              >
              <input
                type="text"
                :value="j.title"
                :placeholder="t('properties.milestoneName')"
                :class="`${controlClass} min-w-0 flex-1`"
                :style="j.reached ? 'text-decoration: line-through' : ''"
                @input="
                  enterMilestone(i, { title: ($event.target as HTMLInputElement).value })
                "
                @change="commitMilestones"
              >
              <input
                type="date"
                :value="j.due ?? ''"
                :class="`${controlClass} w-32 shrink-0`"
                @change="enterDue(i, $event)"
              >
              <button
                type="button"
                class="shrink-0 rounded px-1 py-0.5 text-xs text-faible hover:bg-erreur-fond hover:text-erreur"
                :title="t('properties.removeMilestone')"
                @click="deleteMilestone(i)"
              >
                ✕
              </button>
            </li>
          </ul>
          <button
            type="button"
            class="rounded px-1 py-0.5 text-xs text-doux hover:bg-survol"
            @click="milestoneDraft = addMilestone(milestoneRows)"
          >
            {{ t('properties.milestone') }}
          </button>
        </div>

        <div v-else-if="c.controle === 'variables'" class="py-0.5">
          <ul v-if="Object.keys(variables).length" class="mb-1 space-y-1">
            <li
              v-for="(value, name) in variables"
              :key="name"
              class="flex items-center gap-1.5"
            >
              <input
                type="text"
                :value="name"
                :placeholder="t('properties.variableName')"
                :class="`${controlClass} w-28 shrink-0 font-mono`"
                @change="enterVariableName(String(name), $event)"
              >
              <span class="shrink-0 text-xs text-faible">=</span>
              <input
                type="text"
                :value="showVariableValue(value)"
                :placeholder="t('properties.variableValue')"
                :class="`${controlClass} min-w-0 flex-1 font-mono`"
                @change="enterVariableValue(String(name), $event)"
              >
              <button
                type="button"
                class="shrink-0 rounded px-1 py-0.5 text-xs text-faible hover:bg-erreur-fond hover:text-erreur"
                :title="t('properties.removeVariable')"
                @click="writeVariables(removeVariable(variables, String(name)))"
              >
                ✕
              </button>
            </li>
          </ul>
          <button
            type="button"
            class="rounded px-1 py-0.5 text-xs text-doux hover:bg-survol"
            @click="writeVariables(addVariable(variables))"
          >
            {{ t('properties.variable') }}
          </button>
          <p v-if="Object.keys(variables).length" class="px-1 pt-1 text-xs text-faible">
            {{ t('properties.variablesHint') }}
          </p>
        </div>

        <div v-else-if="c.controle === 'liens'" class="py-0.5">
          <ul v-if="Object.keys(bookmarks).length" class="mb-1 space-y-1">
            <li
              v-for="(target, label) in bookmarks"
              :key="label"
              class="flex items-center gap-1.5"
            >
              <input
                type="text"
                :value="label"
                :placeholder="t('properties.bookmarkLabel')"
                :class="`${controlClass} w-32 shrink-0`"
                @change="enterBookmarkLabel(String(label), $event)"
              >
              <input
                type="text"
                :value="target"
                :placeholder="t('properties.bookmarkTarget')"
                :class="`${controlClass} min-w-0 flex-1 font-mono`"
                @change="enterBookmarkTarget(String(label), $event)"
              >
              <button
                type="button"
                class="shrink-0 rounded px-1 py-0.5 text-xs text-faible hover:bg-erreur-fond hover:text-erreur"
                :title="t('properties.removeBookmark')"
                @click="writeBookmarks(removeBookmark(bookmarks, String(label)))"
              >
                ✕
              </button>
            </li>
          </ul>
          <button
            type="button"
            class="rounded px-1 py-0.5 text-xs text-doux hover:bg-survol"
            @click="writeBookmarks(addBookmark(bookmarks))"
          >
            {{ t('properties.bookmark') }}
          </button>
          <p v-if="Object.keys(bookmarks).length" class="px-1 pt-1 text-xs text-faible">
            {{ t('properties.bookmarksHint') }}
          </p>
        </div>

        <input
          v-else
          type="text"
          :value="text(c.key)"
          :class="fieldClass"
          placeholder="—"
          @change="set(c.key, ($event.target as HTMLInputElement).value)"
        >
      </dd>
    </template>

    <dd v-if="arranged.folded.length" class="col-start-2">
      <button
        type="button"
        class="rounded px-1 py-0.5 text-xs text-doux hover:bg-survol"
        @click="unfolded = !unfolded"
      >
        {{
          unfolded
            ? t('properties.hideEmpty')
            : t('properties.showEmpty', { n: arranged.folded.length })
        }}
      </button>
    </dd>

    <template v-for="c in readOnly" :key="c.key">
      <dt class="py-0.5 text-sm text-doux">{{ READING_LABEL[c.key] ?? c.key }}</dt>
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
              >{{
                l.reached ? '☑' : '☐'
              }}</span
            >
            <span :class="l.reached ? 'text-doux line-through' : ''">{{ l.text }}</span>
          </li>
        </ul>
        <p class="px-1 text-xs text-faible">
          {{ t('properties.editedInMarkdown') }}
        </p>
      </dd>
    </template>
  </dl>
</template>
