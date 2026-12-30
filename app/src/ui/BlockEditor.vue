<script setup lang="ts">
import {
  defaultValueCtx,
  Editor,
  editorViewCtx,
  editorViewOptionsCtx,
  rootCtx,
} from '@milkdown/core'
import { block, BlockProvider, type DeriveContext } from '@milkdown/plugin-block'
import { Plugin } from '@milkdown/prose/state'
import { $prose } from '@milkdown/utils'
import { history } from '@milkdown/plugin-history'
import { listener, listenerCtx } from '@milkdown/plugin-listener'
import { commonmark } from '@milkdown/preset-commonmark'
import { NodeSelection, TextSelection } from '@milkdown/prose/state'
import { gfm } from '@milkdown/preset-gfm'
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { leavesTheVault } from '../domain/preview-click'
import { blockShortcuts } from './milkdown/block-commands'
import type { Anchor } from '../features/formatting/domain/lint'
import { handleOffset } from './milkdown/handle-position'
import { findAnchor } from './milkdown/locate'
import { roundTripPlugins } from './milkdown/plugins'
import { preserveCallouts } from './milkdown/callout'
import { setImageBase, images } from './milkdown/image-base'
import { insert } from './milkdown/insert'
import { filter, templateInsertions } from './milkdown/insertions'
import { openMenu, slash, type SlashState } from './milkdown/slash'
import { useSettings } from './settings-context'
import { useT } from './i18n-context'

const t = useT()

const props = defineProps<{
  content: string
  /** Vault base URL, so relative images resolve. */
  base?: string
  /** Note identifier. Named `noteId`, not `key`: Vue reserves that one. */
  noteId: string
  blocks?: { id: string; name: string; content: string }[]
  /** Where a diagnostic asks to be taken. A new object means « again ». */
  goTo?: { anchor: Anchor } | null
}>()
const emit = defineEmits<{
  update: [content: string]
  choose: [target: string]
  /** A link leaving the vault, for the system to open rather than the webview. */
  openUrl: [url: string]
}>()

const settings = useSettings()
const host = ref<HTMLElement>()
const editor = shallowRef<Editor>()
const error = ref<string>()
const ready = ref(false)
const handle = ref<HTMLElement>()
let provider: BlockProvider | undefined
const slashState = ref<SlashState | null>(null)
const highlight = ref(0)

const propositions = computed(() =>
  slashState.value
    ? filter(slashState.value.filterOn, templateInsertions(props.blocks ?? []))
    : [],
)
watch(propositions, () => (highlight.value = 0))

/** Relays every view update to the block provider, which needs it to initialise. */
const handleTracking = $prose(
  () =>
    new Plugin({
      view: () => ({ update: () => provider?.update() }),
    }),
)

/**
 * Taking the caret to what a diagnostic points at.
 *
 * Driven by a prop rather than an exposed method: this editor is loaded
 * lazily and mounts asynchronously, so a call made the instant one leaves the
 * preview would land before there is a document to search. A prop waits —
 * `mount()` replays it once there is one.
 */
function jump(order?: { anchor: Anchor } | null) {
  if (!order) return
  editor.value?.action((ctx) => {
    const view = ctx.get(editorViewCtx)
    const hit = findAnchor(view.state.doc, order.anchor)
    if (!hit) return
    const { doc, tr } = view.state
    view.dispatch(
      tr
        .setSelection(
          // A wikilink is one node: selected whole, it lights up under
          // `.ProseMirror-selectednode`, which is the point.
          hit.atom
            ? NodeSelection.create(doc, hit.from)
            : TextSelection.create(doc, hit.from, hit.to),
        )
        .scrollIntoView(),
    )
    view.focus()
    // `scrollIntoView()` on the transaction is not enough here: the scrolling
    // container is the window's `<main>`, outside the editor, and the jump
    // landed on the right heading with the page left where it was. The DOM
    // node is asked directly — and centred, so the heading reads in context.
    const at = view.domAtPos(hit.from).node
    const el = at instanceof Element ? at : at.parentElement
    el?.scrollIntoView({ block: 'center' })
  })
}

watch(() => props.goTo, jump)

/**
 * Measures what `handleOffset` needs, on the block the pointer is over.
 *
 * The gutter is read from the list itself rather than written down here: the
 * figure then cannot drift from the stylesheet, at any nesting depth, since
 * each list adds its own padding and the item moves with it.
 */
function offsetOf({ active, blockDom }: DeriveContext) {
  const list = active.el.tagName === 'LI' ? active.el.parentElement : null
  return handleOffset({
    gutter: list ? Number.parseFloat(getComputedStyle(list).paddingLeft) : 0,
    lineHeight: Number.parseFloat(getComputedStyle(active.el).lineHeight),
    handleHeight: blockDom.getBoundingClientRect().height,
  })
}

async function mount(content: string) {
  ready.value = false
  error.value = undefined
  provider?.destroy()
  provider = undefined
  try {
    await editor.value?.destroy()
  } catch {
    // A failed teardown must not prevent remounting.
  }
  slashState.value = null
  // Set before creation: the schema reads it when rendering every image.
  setImageBase(props.base ?? '')
  try {
    editor.value = await create(content)
    editor.value.action((ctx) => {
      // `root`: without it the plugin moves the handle under the view's parent.
      // We hand it over explicitly, and `host` is positioned, so the
      // coordinates floating-ui computes apply to it.
      const p = new BlockProvider({
        ctx,
        content: handle.value!,
        root: host.value,
        // Left of the bullet and on the first line — see `offsetOf`.
        getPlacement: () => 'left-start',
        getOffset: offsetOf,
      })
      provider = p

      /**
       * **What was missing.**
       *
       * `BlockProvider` does nothing until `update()` has been called: that
       * is where it registers with the service, and without that
       * registration it never gets told to show itself. The handle therefore
       * stayed frozen — which we took three times over for a stylesheet
       * problem.
       *
       * Called here *and* on every view update, by the ProseMirror plugin
       * above: the first attempt can fail if the service is not ready yet,
       * and the object retries until it is initialised.
       */
      p.update()
    })
    ready.value = true
    jump(props.goTo)
  } catch (e) {
    // Without this relay, a failure would leave a silent empty area.
    error.value = e instanceof Error ? `${e.message}\n${e.stack ?? ''}` : String(e)
  }
}

function create(content: string) {
  return (
    Editor.make()
      .config((ctx) => {
        ctx.set(rootCtx, host.value!)
        ctx.set(defaultValueCtx, content)
        ctx.update(editorViewOptionsCtx, (p) => ({
          ...p,
          attributes: { class: 'prose-note milkdown-contenu' },
        }))
        ctx.get(listenerCtx).markdownUpdated((_c, next, previous) => {
          // A string fix, not a plugin: see `callout.ts`.
          if (next !== previous) emit('update', preserveCallouts(next))
        })
      })
      .use(commonmark)
      .use(gfm)
      .use(history)
      .use(block)
      .use(listener)
      /*
       * Everything that can touch the document, shared with `milkdown.test.ts`
       * so the round trip is guaranteed for the editor we actually ship.
       */
      .use(roundTripPlugins)
      .use(images)
      .use(handleTracking)
      .use(slash((e) => (slashState.value = e)))
      .use(settings.value.vscodeShortcuts ? blockShortcuts : [])
      .create()
  )
}

function pickInsertion(indice: number) {
  const insertion = propositions.value[indice]
  const state = slashState.value
  if (!insertion || !state || !editor.value) return
  editor.value.action((ctx) =>
    insert(ctx, ctx.get(editorViewCtx), insertion, state.depuis),
  )
  slashState.value = null
}

/** Arrows and Enter drive the menu; anything else goes to the editor. */
function onKey(e: KeyboardEvent) {
  if (!slashState.value || !propositions.value.length) return
  if (e.key === 'ArrowDown') {
    e.preventDefault()
    highlight.value = (highlight.value + 1) % propositions.value.length
  } else if (e.key === 'ArrowUp') {
    e.preventDefault()
    highlight.value =
      (highlight.value - 1 + propositions.value.length) % propositions.value.length
  } else if (e.key === 'Enter') {
    e.preventDefault()
    pickInsertion(highlight.value)
  }
}

/**
 * The `+` handle: creates a block after the hovered one, **and asks what to
 * put in it**.
 *
 * Inserting an empty paragraph and stopping there was the wrong half of the
 * gesture — pressing Enter already does that. What the handle buys is the
 * choice, so it opens the same menu « / » opens, with nothing typed.
 */
function addAfter() {
  const active = provider?.active
  if (!active || !editor.value) return
  editor.value.action((ctx) => {
    const view = ctx.get(editorViewCtx)
    const paragraph = view.state.schema.nodes.paragraph?.create()
    if (!paragraph) return
    const after = active.$pos.pos + active.node.nodeSize
    const tr = view.state.tr.insert(after, paragraph)
    tr.setSelection(TextSelection.near(tr.doc.resolve(after + 1)))
    view.dispatch(tr.scrollIntoView())
    openMenu(view)
  })
  provider?.hide()
}

/**
 * Wikilinks and task checkboxes: both handled by delegation.
 *
 * A click lands on the `<li>` itself **only** when it fell in the marker
 * gutter — the text of the item lives inside a `<p>` child. That is what
 * separates « tick the box » from « put the caret in the text », without
 * measuring pixels.
 */
function onClick(e: MouseEvent) {
  const html = e.target as HTMLElement

  if (html.matches('li[data-checked]')) {
    e.preventDefault()
    toggleTaskInEditor(html)
    return
  }

  const target = html.closest<HTMLElement>('[data-lien]')
  if (target) {
    e.preventDefault()
    emit('choose', target.dataset.link!)
    return
  }

  // Same rule as in the preview: a link out of the vault goes to the system,
  // never to this webview, which has no way back.
  const outward = html.closest<HTMLAnchorElement>('a[href]')
  if (outward && leavesTheVault(outward.getAttribute('href'))) {
    e.preventDefault()
    emit('openUrl', outward.getAttribute('href')!)
  }
}

/** Flips a task item's `checked` attribute, through ProseMirror. */
function toggleTaskInEditor(li: HTMLElement) {
  editor.value?.action((ctx) => {
    const view = ctx.get(editorViewCtx)
    const pos = view.posAtDOM(li, 0)
    const $pos = view.state.doc.resolve(pos)
    for (let d = $pos.depth; d > 0; d--) {
      const node = $pos.node(d)
      if (node.type.name !== 'list_item' && node.type.name !== 'listItem') continue
      const before = $pos.before(d)
      view.dispatch(
        view.state.tr.setNodeMarkup(before, undefined, {
          ...node.attrs,
          checked: !node.attrs.checked,
        }),
      )
      return
    }
  })
}

onMounted(() => void mount(props.content))

// Remount only when the note changes: remounting on every keystroke would
// destroy the caret and the undo history.
watch(
  () => props.noteId,
  () => void mount(props.content),
)

onBeforeUnmount(() => {
  provider?.destroy()
  void editor.value?.destroy()
})
</script>

<template>
  <!-- biome-ignore lint/a11y/noStaticElementInteractions: delegation — the click
    is routed to the checkbox, wikilink or outward link it landed on, each of
    them focusable. The keyboard is served by `@keydown.capture` on this same
    element, which drives the insertion menu. -->
  <div class="relative" @keydown.capture="onKey" @click="onClick">
    <pre
      v-if="error"
      class="mb-3 overflow-x-auto whitespace-pre-wrap rounded-md border border-erreur-bordure bg-erreur-fond p-3 text-xs text-erreur"
    >{{ t('blockEditor.startFailed') }}

{{ error }}</pre>

    <p v-else-if="!ready" class="py-4 text-sm text-doux">
      {{ t('blockEditor.loading') }}
    </p>

    <div v-show="ready && !error" ref="host" class="relative min-h-[50vh]" />

    <!--
      Block handles. Always present in the DOM: BlockProvider positions and
      hides them itself, and it needs a mounted element to do so.
    -->
    <div
      ref="handle"
      class="absolute flex items-center gap-0.5 text-faible"
      data-poignee-bloc
    >
      <button
        type="button"
        class="rounded px-1 text-sm leading-none hover:bg-survol hover:text-texte"
        :title="t('blockEditor.insertBlockBelow')"
        @click="addAfter"
      >
        +
      </button>
      <span
        draggable="true"
        class="cursor-grab rounded px-1 text-sm leading-none hover:bg-survol hover:text-texte active:cursor-grabbing"
        :title="t('blockEditor.moveBlock')"
        >⠿</span
      >
    </div>

    <ul
      v-if="slashState && propositions.length"
      class="fixed z-40 max-h-72 w-64 overflow-y-auto rounded-lg border border-bordure bg-surface py-1 shadow-lg"
      :style="{ top: `${slashState.haut + 4}px`, left: `${slashState.gauche}px` }"
    >
      <li v-for="(p, i) in propositions" :key="p.key">
        <button
          type="button"
          class="block w-full px-3 py-1.5 text-left text-sm"
          :class="i === highlight ? 'bg-survol' : 'hover:bg-survol'"
          @mouseenter="highlight = i"
          @click="pickInsertion(i)"
        >
          {{ p.label }}
        </button>
      </li>
    </ul>
  </div>
</template>
