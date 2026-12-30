<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { ancestorsOf, folderRows } from '../domain/folders'
import type { Entity, EntityType } from '../domain/types'
import { MAIN_VIEWS, type MainView } from '../domain/views'
import { SIDEBAR_WIDTH, type Settings } from '../domain/settings'
import type { IndexPort } from '../ports'
import { useSettings } from './settings-context'
import { useDismiss } from './dismiss'
import { useT } from './i18n-context'
import { messageOf } from '../domain/errors'
import type { BulkField } from '../domain/bulk'
import BulkBar from './BulkBar.vue'

const t = useT()
const settings = useSettings()

const props = defineProps<{
  entities: Entity[]
  index: IndexPort
  selected?: string
  viewActive?: MainView
  /** Sets a field on many notes; resolves to whether it went through. */
  bulkSet: (ids: string[], field: BulkField, value: string) => Promise<boolean>
}>()
const emit = defineEmits<{
  choose: [id: string]
  navigate: [view: MainView]
  updateSettings: [patch: Partial<Settings>]
}>()

/**
 * A glyph per view, kept here rather than in `MAIN_VIEWS`.
 *
 * The domain names which view it is; how to draw it is the interface's
 * business — the same split that keeps the label a translation key there.
 * Geometric shapes on purpose, and no emoji: those render differently on
 * every platform, and in colour, which this sidebar is not.
 */
const ICONS: Record<string, string> = {
  tableau: '▦',
  review: '◉',
  agenda: '▤',
  gantt: '▬',
  decisions: '◈',
  recherche: '⌕',
  entretien: '⌗',
}

const viewsMenu = ref(false)
const menu = ref<HTMLElement>()
useDismiss(menu, viewsMenu, () => (viewsMenu.value = false))

const aside = ref<HTMLElement>()

/**
 * Dragging the panel's edge.
 *
 * The width being dragged is held **locally** and only committed on release:
 * emitting on every pointer move would write the settings file a hundred
 * times across one gesture.
 */
const dragged = ref<number | null>(null)
const width = computed(() => `${dragged.value ?? settings.value.largeurSidebar}px`)

/** A step the keyboard can take, for a gesture the pointer owns otherwise. */
const STEP = 16

const clamp = (px: number) =>
  Math.round(Math.min(Math.max(px, SIDEBAR_WIDTH.min), SIDEBAR_WIDTH.max))

function startResize(e: PointerEvent) {
  ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  dragged.value = settings.value.largeurSidebar
}

function onResize(e: PointerEvent) {
  if (dragged.value === null) return
  // Measured from the panel's own left edge, not from the window's: the panel
  // is the leftmost thing today, and this does not depend on it staying so.
  const left = aside.value?.getBoundingClientRect().left ?? 0
  dragged.value = clamp(e.clientX - left)
}

function endResize(e: PointerEvent) {
  if (dragged.value === null) return
  ;(e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId)
  emit('updateSettings', { largeurSidebar: dragged.value })
  dragged.value = null
}

function nudge(by: number) {
  emit('updateSettings', {
    largeurSidebar: clamp(settings.value.largeurSidebar + by),
  })
}

const visibleViews = computed(() =>
  MAIN_VIEWS.filter((v) => !settings.value.sidebarViewsHidden.includes(v.key)),
)

function toggleView(key: string) {
  const hidden = settings.value.sidebarViewsHidden
  emit('updateSettings', {
    sidebarViewsHidden: hidden.includes(key)
      ? hidden.filter((k) => k !== key)
      : [...hidden, key],
  })
}

const SECTIONS: { type: EntityType; label: string }[] = [
  { type: 'projet', label: 'sidebar.projects' },
  { type: 'action', label: 'sidebar.actions' },
  { type: 'reunion', label: 'sidebar.meetings' },
  { type: 'decision', label: 'sidebar.decisions' },
  { type: 'note', label: 'sidebar.notes' },
  { type: 'personne', label: 'sidebar.people' },
]

type Sort = 'titre' | 'cree' | 'modifie' | 'echeance'

const SORTS: { key: Sort; label: string }[] = [
  { key: 'modifie', label: 'sidebar.modified' },
  { key: 'cree', label: 'sidebar.created' },
  { key: 'echeance', label: 'sidebar.due' },
  { key: 'titre', label: 'sidebar.title' },
]

const nav = ref<HTMLElement>()
const search = ref('')
const view = ref<'type' | 'dossier'>('type')
const tri = ref<Sort>('modifie')
const descendant = ref(true)
const results = ref<Entity[] | null>(null)
const error = ref<string>()
const replies = ref(new Set<string>())

// Search goes through the index (FTS5 natively), not a local filter: it is
// what will have to hold up on a vault of several thousand notes.
watch(search, async (q) => {
  const text = q.trim()
  if (!text) {
    results.value = null
    error.value = undefined
    return
  }
  try {
    const r = await props.index.chercher({ text, limite: 60 })
    results.value = r.map((x) => x.entity)
    error.value = undefined
  } catch (e) {
    results.value = []
    error.value = messageOf(e, t)
  }
})

/**
 * Entities with no value for the sort key — a note with no due date — go to the
 * end of the list whichever way it is sorted, rather than crowding the top.
 */
function compare(a: Entity, b: Entity): number {
  if (tri.value === 'titre') return a.title.localeCompare(b.title, 'fr')
  const va = (a as unknown as Record<string, unknown>)[tri.value]
  const vb = (b as unknown as Record<string, unknown>)[tri.value]
  if (!va && !vb) return a.title.localeCompare(b.title, 'fr')
  if (!va) return 1
  if (!vb) return -1
  return String(va).localeCompare(String(vb))
}

const sort = (list: Entity[]): Entity[] => {
  const outputs = [...list].sort(compare)
  // Sorting by title stays ascending alphabetical: reversing it makes no sense.
  return descendant.value && tri.value !== 'titre' ? outputs.reverse() : outputs
}

interface Group {
  key: string
  label: string
  entities: Entity[]
  /** Nesting depth, for the indent. Always 0 when grouping by type. */
  depth?: number
  /** Notes at and below this heading; defaults to the ones listed under it. */
  total?: number
}

// `label` carries text ready to show: sections are translated here, folders
// carry their path, which does not translate.
const byType = (): Group[] =>
  SECTIONS.map((s) => ({
    key: s.type,
    label: t(s.label),
    depth: 0,
    entities: sort(props.entities.filter((e) => e.type === s.type)),
  }))
    .map((g) => ({ ...g, total: g.entities.length }))
    .filter((g) => g.entities.length > 0)

/**
 * Groups by folder, as a tree.
 *
 * It used to be flat: `documentation/ors` and `documentation/crm` sat side by
 * side as two unrelated headings, and `documentation` was not a thing one
 * could fold. `folderRows` does the nesting; the count on a heading is what
 * lies under it, not only what is filed directly in it.
 */
const byFolder = (): Group[] =>
  folderRows(props.entities, replies.value).map((r) => ({
    key: r.path,
    label: r.name,
    depth: r.depth,
    total: r.total,
    entities: sort(r.entities),
  }))

const groupes = computed(() => (view.value === 'type' ? byType() : byFolder()))

/**
 * Reveals a note in the tree: clears the filter, unfolds the section holding
 * it, then scrolls it into view.
 */
async function reveal(id: string) {
  search.value = ''
  const entity = props.entities.find((e) => e.id === id)
  if (!entity) return
  // Unfolding the note's own folder is not enough: with an ancestor folded,
  // its row is not on screen to scroll to.
  const keys = view.value === 'type' ? [entity.type] : ancestorsOf(id)
  const s = new Set(replies.value)
  for (const k of keys) s.delete(k)
  replies.value = s
  // Wait for the render: the element does not exist while the section is folded.
  await nextTick()
  nav.value
    ?.querySelector(`[data-id="${CSS.escape(id)}"]`)
    ?.scrollIntoView({ block: 'center', behavior: 'smooth' })
}

defineExpose({ reveal })

/* ------------------------------------------------------------- selection */

/**
 * Notes picked for a bulk gesture, apart from the one that is open.
 *
 * The gestures are the Finder's: ⌘-click adds or removes a row, ⇧-click
 * takes the run from the last ⌘-clicked row, ⌘-click on a heading takes the
 * whole group. A plain click still opens, and lets go of the selection — it
 * is the gesture that says « I am done picking ».
 */
const picked = ref(new Set<string>())
const anchor = ref<string>()

/** The rows on screen, in order: what a ⇧-click runs across. */
const visibleIds = computed(() =>
  results.value
    ? results.value.map((e) => e.id)
    : groupes.value.flatMap((g) =>
        replies.value.has(g.key) ? [] : g.entities.map((e) => e.id),
      ),
)

function pick(ids: string[], on: boolean) {
  const s = new Set(picked.value)
  for (const id of ids) {
    if (on) s.add(id)
    else s.delete(id)
  }
  picked.value = s
}

function clearPicked() {
  picked.value = new Set()
  anchor.value = undefined
}

function onRow(e: MouseEvent, id: string) {
  if (e.metaKey || e.ctrlKey) {
    pick([id], !picked.value.has(id))
    anchor.value = id
    return
  }
  const from = anchor.value ?? props.selected
  if (e.shiftKey && from) {
    const list = visibleIds.value
    const [i, j] = [list.indexOf(from), list.indexOf(id)]
    if (i >= 0 && j >= 0) {
      pick(list.slice(Math.min(i, j), Math.max(i, j) + 1), true)
      anchor.value ??= from
      return
    }
  }
  clearPicked()
  emit('choose', id)
}

/**
 * A heading's notes: by type, its section; by folder, everything **below**
 * it, subfolders included — an import lands as a tree, and it is the tree one
 * wants to attach. The root holds only the loose notes, or ⌘-clicking it
 * would take the whole vault.
 */
const members = (g: Group): string[] =>
  view.value === 'type' || g.key === '/'
    ? g.entities.map((e) => e.id)
    : props.entities.filter((e) => e.id.startsWith(`${g.key}/`)).map((e) => e.id)

function onHeading(e: MouseEvent, g: Group) {
  if (e.metaKey || e.ctrlKey) {
    const ids = members(g)
    pick(ids, !ids.every((id) => picked.value.has(id)))
    return
  }
  toggle(g.key)
}

/** Picked outranks open: it is the state one is in the middle of building. */
const rowClass = (id: string) =>
  picked.value.has(id) ? 'bg-actif' : id === props.selected ? 'bg-survol' : ''

const toggle = (key: string) => {
  const s = new Set(replies.value)
  if (s.has(key)) s.delete(key)
  else s.add(key)
  replies.value = s
}
</script>

<template>
  <aside
    ref="aside"
    class="relative flex h-full shrink-0 flex-col border-r border-bordure bg-surface"
    :style="{ width }"
    @keydown.esc="clearPicked"
  >
    <div class="border-b border-bordure p-3">
      <div class="mb-1 flex items-center gap-1">
        <button
          type="button"
          class="flex min-w-0 flex-1 items-center gap-1 rounded px-1 py-0.5 text-left text-xs font-semibold text-doux hover:bg-survol"
          @click="
            emit('updateSettings', {
              sidebarViewsFolded: !settings.sidebarViewsFolded,
            })
          "
        >
          <span class="inline-block w-3 shrink-0">{{
            settings.sidebarViewsFolded ? '›' : '⌄'
          }}</span>
          <span class="truncate">{{ t('sidebar.views') }}</span>
        </button>
        <!--
          The chooser floats **over** the list it governs. In the flow it
          pushed the views down and showed the same seven labels twice, one
          set above the other — read as a duplicate, which is exactly what it
          looked like.
        -->
        <div ref="menu" class="relative shrink-0">
          <button
            type="button"
            class="rounded px-1 py-0.5 text-xs text-faible hover:bg-survol hover:text-texte"
            :class="viewsMenu ? 'bg-survol text-texte' : ''"
            :title="t('sidebar.chooseViews')"
            @click="viewsMenu = !viewsMenu"
          >
            ⋯
          </button>

          <!--
            Which views to show. Hidden, not removed: the one that is open
            stays open, and nothing about the application changes.
          -->
          <ul
            v-if="viewsMenu"
            class="absolute right-0 z-30 mt-1 w-56 rounded-md border border-bordure bg-surface p-1 shadow-lg"
          >
            <li v-for="v in MAIN_VIEWS" :key="v.key">
              <button
                type="button"
                class="flex w-full items-center gap-2 rounded px-1.5 py-1 text-left text-xs hover:bg-survol"
                @click="toggleView(v.key)"
              >
                <span class="w-3 shrink-0 text-faible">{{
                  settings.sidebarViewsHidden.includes(v.key) ? '☐' : '☑'
                }}</span>
                <span class="w-4 shrink-0 text-faible">{{ ICONS[v.key] }}</span>
                <span class="min-w-0 flex-1 truncate">{{ t(v.label) }}</span>
              </button>
            </li>
          </ul>
        </div>
      </div>

      <template v-if="!settings.sidebarViewsFolded">
        <button
          type="button"
          v-for="v in visibleViews"
          :key="v.key"
          class="mb-0.5 flex w-full items-center gap-2 rounded-md px-2 py-1 text-left text-sm hover:bg-survol"
          :class="!selected && viewActive === v.key ? 'bg-survol font-medium' : ''"
          @click="emit('navigate', v.key)"
        >
          <span class="w-4 shrink-0 text-center text-faible">{{ ICONS[v.key] }}</span>
          <span class="min-w-0 flex-1 truncate">{{ t(v.label) }}</span>
        </button>
      </template>
      <div class="mb-2" />
      <input
        v-model="search"
        type="search"
        :placeholder="t('sidebar.filter')"
        class="w-full rounded-md border border-forte bg-transparent px-2 py-1.5 text-sm outline-none placeholder:text-faible focus:border-focus"
      >

      <div class="mt-2 flex rounded-md border border-forte">
        <button
          type="button"
          v-for="v in ['type', 'dossier'] as const"
          :key="v"
          class="flex-1 py-1 text-xs first:rounded-l-md last:rounded-r-md"
          :class="view === v ? 'bg-actif' : 'hover:bg-survol'"
          @click="view = v"
        >
          {{ t(v === 'type' ? 'sidebar.byType' : 'sidebar.byFolder') }}
        </button>
      </div>

      <div class="mt-2 flex items-center gap-1">
        <select
          v-model="tri"
          class="min-w-0 flex-1 rounded-md border border-forte bg-transparent px-1.5 py-1 text-xs outline-none"
          :title="t('sidebar.sortBy')"
        >
          <option v-for="o in SORTS" :key="o.key" :value="o.key">{{ t(o.label) }}</option>
        </select>
        <button
          type="button"
          class="rounded-md border border-forte px-2 py-1 text-xs hover:bg-survol disabled:opacity-40"
          :disabled="tri === 'titre'"
          :title="t(descendant ? 'sidebar.newestFirst' : 'sidebar.oldestFirst')"
          @click="descendant = !descendant"
        >
          {{ descendant ? '↓' : '↑' }}
        </button>
      </div>
    </div>

    <nav ref="nav" class="flex-1 overflow-y-auto p-2">
      <p v-if="error" class="px-2 py-3 text-xs text-alerte">
        {{ error }}
      </p>

      <template v-else-if="results">
        <div class="flex items-baseline justify-between px-2 py-1">
          <p class="text-xs text-doux">
            {{ t('sidebar.results', { n: results.length }) }}
          </p>
          <button
            type="button"
            class="text-xs text-lien underline-offset-2 hover:underline"
            @click="emit('navigate', 'recherche')"
          >
            {{ t('sidebar.showAll') }}
          </button>
        </div>
        <button
          type="button"
          v-for="e in results"
          :key="e.id"
          class="block w-full truncate rounded px-2 py-1 text-left text-sm hover:bg-survol"
          :class="rowClass(e.id)"
          :aria-pressed="picked.size ? picked.has(e.id) : undefined"
          @click="onRow($event, e.id)"
        >
          {{ e.title }}
          <span class="ml-1 text-xs text-faible">{{ e.type }}</span>
        </button>
      </template>

      <template v-else>
        <section v-for="g in groupes" :key="g.key" class="mb-0.5">
          <button
            type="button"
            class="flex w-full items-center gap-1 rounded px-2 py-1 text-left text-xs font-semibold text-doux hover:bg-survol"
            :style="{ paddingLeft: `${0.5 + (g.depth ?? 0) * 0.75}rem` }"
            :title="t('bulk.hint')"
            @click="onHeading($event, g)"
          >
            <span class="inline-block w-3 shrink-0">{{
              replies.has(g.key) ? '›' : '⌄'
            }}</span>
            <span class="min-w-0 flex-1 truncate font-mono">{{ g.label }}</span>
            <span class="shrink-0 tabular-nums text-faible">{{
              g.total ?? g.entities.length
            }}</span>
          </button>
          <button
            type="button"
            v-for="e in replies.has(g.key) ? [] : g.entities"
            :key="e.id"
            :data-id="e.id"
            class="flex w-full items-baseline gap-2 rounded py-1 pr-2 text-left text-sm hover:bg-survol"
            :style="{ paddingLeft: `${1.5 + (g.depth ?? 0) * 0.75}rem` }"
            :class="rowClass(e.id)"
            :aria-pressed="picked.size ? picked.has(e.id) : undefined"
            @click="onRow($event, e.id)"
          >
            <span class="min-w-0 flex-1 truncate">{{ e.title }}</span>
            <span
              v-if="tri !== 'titre'"
              class="shrink-0 font-mono text-[10px] text-faible"
              >{{
                String((e as never)[tri] ?? '—').slice(0, 10)
              }}</span
            >
          </button>
        </section>
      </template>
    </nav>

    <!--
      The gestures for a selection. At the foot of the panel, where the eye
      already is after picking; and only while something is picked, so the
      panel is unchanged for anyone who never ⌘-clicks.
    -->
    <BulkBar
      v-if="picked.size"
      class="border-t border-bordure"
      :ids="[...picked]"
      :entities="entities"
      :bulk-set="bulkSet"
      @clear="clearPicked"
    />
    <!--
      The edge is the handle. A button and not a bare `div`: the gesture has a
      keyboard equivalent — the arrows move it a step at a time — and the panel
      cannot be dragged shut, `SIDEBAR_WIDTH` holding both ends.
    -->
    <button
      type="button"
      class="absolute inset-y-0 -right-1 z-40 w-2 cursor-col-resize bg-transparent hover:bg-accent/30"
      :class="dragged !== null ? 'bg-accent/40' : ''"
      :aria-label="t('sidebar.resize')"
      :title="t('sidebar.resize')"
      @pointerdown.prevent="startResize"
      @pointermove="onResize"
      @pointerup="endResize"
      @pointercancel="endResize"
      @keydown.left.prevent="nudge(-STEP)"
      @keydown.right.prevent="nudge(STEP)"
    />
  </aside>
</template>
