<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import {
  splitSections,
  foldable,
  visibleSections,
  headingOf,
  foldsHiding,
  type NoteSection,
} from '../domain/outline'
import { splitRender } from '../domain/render'
import type { IndexPort, RunnerPort } from '../ports'
import { FEATURES, fenceParsers, type FenceContribution } from '../features'
import { clickIntent, leavesTheVault } from '../domain/preview-click'
import { useT } from './i18n-context'
import { useSettings } from './settings-context'

const props = defineProps<{
  content: string
  index: IndexPort
  runner: RunnerPort
  base?: string
  /** Values handed to the code cells, as `vars`. */
  vaultVariables?: Record<string, unknown>
  noteVariables?: Record<string, unknown>
}>()
const emit = defineEmits<{
  choose: [target: string]
  /** A link leaving the vault, for the system to open rather than the webview. */
  openUrl: [url: string]
  output: [end: number, text: string]
  /** A checkbox was clicked, at this **absolute** line in the note. */
  task: [line: number]
}>()

const settings = useSettings()
const t = useT()

/**
 * The note, cut into foldable sections.
 *
 * Folding is done on the source rather than the rendered HTML, so a `hub`
 * fence or a code cell sitting between two headings lands in the right
 * section. Each section renders its own body, shifted back to its absolute
 * offset — a code cell writes its output at an absolute position.
 */
const sections = computed(() => splitSections(props.content))

const foldedIds = ref(new Set<string>())

const visibles = computed(() => visibleSections(sections.value, foldedIds.value))

/**
 * The fences the features switched on claim. The preview names none of them
 * (ADR-0017): a fence whose feature is off is claimed by nobody and renders
 * as code, as it stands — rather than hiding.
 */
const parsers = computed(() => fenceParsers(FEATURES, settings.value))

const contributions = new Map(
  FEATURES.filter((f) => f.fence).map((f) => [f.id, f.fence as FenceContribution]),
)

const renderedOnes = computed(() =>
  sections.value.map((s) => ({
    section: s,
    titre: s.header ? splitRender(s.header, props.base) : [],
    segments: splitRender(s.corps, props.base, parsers.value),
  })),
)

function toggle(id: string) {
  const s = new Set(foldedIds.value)
  if (s.has(id)) s.delete(id)
  else s.add(id)
  foldedIds.value = s
}

const allFolded = computed(
  () =>
    foldable(sections.value).length > 0 &&
    foldable(sections.value).every((s) => foldedIds.value.has(s.id)),
)

/** One control for the whole note: unfolding one by one is tedious. */
function toggleAll() {
  foldedIds.value = allFolded.value
    ? new Set()
    : new Set(foldable(sections.value).map((s) => s.id))
}

const labelOf = (s: NoteSection) => headingOf(s)

const root = ref<HTMLElement>()

/**
 * Brings a section into view, unfolding only what hides it.
 *
 * Called by the outline. Scrolling to an element that a fold has taken out of
 * the document would do nothing, and silently — so the folded ancestors open
 * first, and the scroll waits for them to render.
 */
async function reveal(id: string) {
  const hiding = foldsHiding(sections.value, id, foldedIds.value)
  if (hiding.length) {
    const s = new Set(foldedIds.value)
    for (const h of hiding) s.delete(h)
    foldedIds.value = s
    await nextTick()
  }
  root.value
    ?.querySelector(`[data-section-id="${id}"]`)
    ?.scrollIntoView({ block: 'start', behavior: 'smooth' })
}

defineExpose({ reveal })

/**
 * What the note's cells have computed so far.
 *
 * A cell runs in a process that is gone the moment it ends, so a value one
 * cell assigns to `vars` is kept here and handed to the next — the whole
 * point of being able to compute in one place and reuse further down.
 *
 * **Deliberately ephemeral.** It lives as long as this view does, and the
 * view is remounted per note, so closing the note forgets it. Nothing is
 * written to the vault: a cell that quietly rewrote the note's frontmatter
 * would be a gesture made on its own, which is precisely what this product
 * does not do.
 */
const computedVars = ref<Record<string, unknown>>({})

const keepComputed = (values: Record<string, unknown>) => {
  computedVars.value = { ...computedVars.value, ...values }
}

/**
 * The component and props of one fence. `offsetBy` shifts a position the
 * block reports — a cell's output — back to the whole note.
 */
function fenceView(feature: string, data: unknown, source: string, offsetBy: number) {
  const f = contributions.get(feature)!
  return {
    component: f.component,
    props: f.props({
      data,
      source,
      index: props.index,
      runner: props.runner,
      variables: {
        vault: props.vaultVariables,
        note: props.noteVariables,
        run: computedVars.value,
      },
      events: {
        onChoose: (id: string) => emit('choose', id),
        onOutput: (end: number, text: string) => emit('output', end + offsetBy, text),
        onVariables: keepComputed,
      },
    }),
  }
}

/**
 * Apart from `renderedOnes` so that a cell handing on a value redraws the
 * blocks, not the whole note's Markdown.
 */
const fenceViews = computed(() =>
  renderedOnes.value.map((r) =>
    r.segments.map((s) =>
      s.genre === 'fence'
        ? fenceView(s.feature, s.data, s.source, r.section.offsetBy)
        : null,
    ),
  ),
)

/** Absolute line of a checkbox: its own, plus the offset of the section it sits in. */
function absoluteLine(box: HTMLElement): number {
  const section = box.closest<HTMLElement>('[data-section-line]')
  return Number(section?.dataset.sectionLine ?? 0) + Number(box.dataset.line)
}

/**
 * Wikilinks and checkboxes are rendered as HTML: clicks are caught by
 * delegation, which is also what lets a section carry its own line offset.
 *
 * A click anywhere on a task's line ticks it — the box alone is a very small
 * target. `clickIntent` holds the ordering that keeps that from stealing
 * clicks aimed at the box or at a link inside the task's text.
 */
function onClick(e: MouseEvent) {
  const html = e.target as HTMLElement

  const box = html.closest<HTMLInputElement>('input.tache[data-ligne]')
  const link = html.closest<HTMLElement>('[data-lien]')
  const outward = html.closest<HTMLAnchorElement>('a[href]')
  const item = html.closest<HTMLElement>('li.tache-item')
  // This item's own box, not a subtask's: `closest` has already returned
  // the innermost `li`.
  const ownBox = item?.querySelector<HTMLInputElement>('input.tache[data-ligne]')

  switch (
    clickIntent({
      onBox: !!box,
      onLink: !!link,
      onExternal: leavesTheVault(outward?.getAttribute('href')),
      inTask: !!ownBox,
      selecting: !!window.getSelection()?.toString(),
    })
  ) {
    case 'box':
      // The source is the truth: the box is redrawn from the saved note, never
      // from the click. A rejected toggle must not leave a ticked box behind.
      e.preventDefault()
      emit('task', absoluteLine(box!))
      return
    case 'link':
      e.preventDefault()
      emit('choose', link!.dataset.link!)
      return
    case 'external':
      // Never let the webview follow it: it would replace Cairn with the page.
      e.preventDefault()
      emit('openUrl', outward!.getAttribute('href')!)
      return
    case 'task':
      e.preventDefault()
      emit('task', absoluteLine(ownBox!))
      return
    default:
      return
  }
}
</script>

<template>
  <!--
    This root carries no behaviour of its own: `clickIntent` routes the click
    to what it actually landed on — a checkbox, a wikilink, a link out of the
    vault — each of which is a focusable, keyboard-operable element. Giving
    the container a role would announce a control that does not exist.
  -->
  <!-- biome-ignore lint/a11y/noStaticElementInteractions: delegation, see above -->
  <!-- biome-ignore lint/a11y/useKeyWithClickEvents: delegation, see above -->
  <div ref="root" @click="onClick">
    <div
      v-if="foldable(sections).length || Object.keys(computedVars).length"
      class="mb-2 flex items-center justify-end gap-2"
    >
      <!--
        The computed values are state the note does not carry. A way to drop
        them is what makes them honest: otherwise a cell keeps seeing a value
        one cannot find anywhere.
      -->
      <button
        type="button"
        v-if="Object.keys(computedVars).length"
        class="rounded px-1.5 py-0.5 font-mono text-xs text-lien hover:bg-survol"
        :title="t('preview.forgetComputedHint')"
        @click="computedVars = {}"
      >
        ↻ {{ t('preview.forgetComputed', { n: Object.keys(computedVars).length }) }}
      </button>
      <button
        type="button"
        v-if="foldable(sections).length"
        class="rounded px-1.5 py-0.5 text-xs text-faible hover:bg-survol hover:text-doux"
        @click="toggleAll"
      >
        {{ t(allFolded ? 'preview.expandAll' : 'preview.collapseAll') }}
      </button>
    </div>

    <template v-for="(r, k) in renderedOnes" :key="r.section.id">
      <div
        v-if="visibles[k]"
        :data-section-id="r.section.id"
        :data-section-line="r.section.ligneDebut"
      >
        <!-- The heading, clickable across its full width. -->
        <div v-if="r.section.level" class="group flex items-baseline gap-1">
          <button
            type="button"
            class="shrink-0 rounded px-0.5 text-xs text-faible opacity-0 transition-opacity hover:bg-survol group-hover:opacity-100"
            :class="foldedIds.has(r.section.id) ? 'opacity-100' : ''"
            :title="
              t(
                foldedIds.has(r.section.id)
                  ? 'preview.expandSection'
                  : 'preview.collapseSection',
              )
            "
            :aria-expanded="!foldedIds.has(r.section.id)"
            @click="toggle(r.section.id)"
          >
            {{ foldedIds.has(r.section.id) ? '▸' : '▾' }}
          </button>
          <!--
            Folding by clicking the heading is a convenience on top of the
            button sitting right beside it, which is focusable and carries
            `aria-expanded`. The keyboard path exists; this is the wide target.
          -->
          <!-- v-html : markdown-it, `html: false` -->
          <!-- biome-ignore lint/a11y/noStaticElementInteractions: duplicates the adjacent button -->
          <!-- biome-ignore lint/a11y/useKeyWithClickEvents: duplicates the adjacent button -->
          <div
            class="prose-note min-w-0 flex-1 cursor-pointer"
            :title="labelOf(r.section)"
            @click="toggle(r.section.id)"
            v-html="r.titre[0]?.genre === 'markdown' ? r.titre[0].html : ''"
          />
        </div>

        <template v-if="!foldedIds.has(r.section.id)">
          <template v-for="(s, i) in r.segments" :key="i">
            <!-- v-html: markdown-it, html disabled -->
            <div v-if="s.genre === 'markdown'" class="prose-note" v-html="s.html" />
            <component
              :is="fenceViews[k][i]!.component"
              v-else-if="s.genre === 'fence'"
              v-bind="fenceViews[k][i]!.props"
            />
            <div
              v-else
              class="my-4 rounded-lg border border-alerte-bordure bg-alerte-fond p-3"
            >
              <p class="text-sm font-medium text-alerte">
                {{ t('preview.invalidHubBlock') }} {{ s.message }}
              </p>
              <pre class="mt-2 overflow-x-auto font-mono text-xs text-alerte">{{
                s.source
              }}</pre>
            </div>
          </template>
        </template>
      </div>
    </template>
  </div>
</template>
