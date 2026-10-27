<script setup lang="ts">
import {
  defaultValueCtx,
  Editor,
  editorViewCtx,
  editorViewOptionsCtx,
  rootCtx,
} from '@milkdown/core'
import { block, BlockProvider } from '@milkdown/plugin-block'
import { Plugin } from '@milkdown/prose/state'
import { $prose } from '@milkdown/utils'
import { history } from '@milkdown/plugin-history'
import { listener, listenerCtx } from '@milkdown/plugin-listener'
import { commonmark } from '@milkdown/preset-commonmark'
import { TextSelection } from '@milkdown/prose/state'
import { gfm } from '@milkdown/preset-gfm'
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { raccourcisBlocs } from './milkdown/block-commands'
import { fidelite } from './milkdown/fidelity'
import { preserverEncadres } from './milkdown/callout'
import { definirBaseImages, images } from './milkdown/image-base'
import { inserer } from './milkdown/insert'
import { filter, insertionsDeModeles } from './milkdown/insertions'
import { ouvrirMenu, slash, type EtatSlash } from './milkdown/slash'
import { useReglages } from './settings-context'
import { useT } from './i18n-context'

const t = useT()

const props = defineProps<{
  content: string
  /** Vault base URL, so relative images resolve. */
  base?: string
  /** Note identifier. Named `noteId`, not `key`: Vue reserves that one. */
  noteId: string
  blocks?: { id: string; name: string; content: string }[]
}>()
const emit = defineEmits<{ update: [content: string]; choose: [cible: string] }>()

const settings = useReglages()
const hote = ref<HTMLElement>()
const editeur = shallowRef<Editor>()
const error = ref<string>()
const pret = ref(false)
const poignee = ref<HTMLElement>()
let fournisseur: BlockProvider | undefined
const etatSlash = ref<EtatSlash | null>(null)
const surligne = ref(0)

const propositions = computed(() =>
  etatSlash.value
    ? filter(etatSlash.value.filtre, insertionsDeModeles(props.blocks ?? []))
    : [],
)
watch(propositions, () => (surligne.value = 0))

/** Relays every view update to the block provider, which needs it to initialise. */
const suiviPoignee = $prose(
  () =>
    new Plugin({
      view: () => ({ update: () => fournisseur?.update() }),
    }),
)

async function monter(content: string) {
  pret.value = false
  error.value = undefined
  fournisseur?.destroy()
  fournisseur = undefined
  try {
    await editeur.value?.destroy()
  } catch {
    // A failed teardown must not prevent remounting.
  }
  etatSlash.value = null
  // Posée avant la création : le schéma la lit au rendu de chaque image.
  definirBaseImages(props.base ?? '')
  try {
    editeur.value = await create(content)
    editeur.value.action((ctx) => {
      // `root` : sans lui le greffon déplace la poignée sous le parent de la
      // vue. On la lui donne explicitement, et `hote` est positionné, donc
      // les coordonnées calculées par floating-ui s'y appliquent.
      const p = new BlockProvider({ ctx, content: poignee.value!, root: hote.value })
      fournisseur = p

      /**
       * **Ce qui manquait.**
       *
       * `BlockProvider` ne fait rien tant que `update()` n'a pas été appelé :
       * c'est là qu'il s'enregistre auprès du service, et sans cet
       * enregistrement il ne reçoit jamais l'ordre de se montrer. La poignée
       * restait donc figée — ce qu'on a pris trois fois pour un problème de
       * feuille de style.
       *
       * Appelé ici *et* à chaque mise à jour de la vue, par le greffon
       * ProseMirror plus haut : la première tentative peut échouer si le
       * service n'est pas encore prêt, et l'objet réessaie tant qu'il n'est
       * pas initialisé.
       */
      p.update()
    })
    pret.value = true
  } catch (e) {
    // Without this relay, a failure would leave a silent empty area.
    error.value = e instanceof Error ? `${e.message}\n${e.stack ?? ''}` : String(e)
  }
}

function create(content: string) {
  return Editor.make()
    .config((ctx) => {
      ctx.set(rootCtx, hote.value!)
      ctx.set(defaultValueCtx, content)
      ctx.update(editorViewOptionsCtx, (p) => ({
        ...p,
        attributes: { class: 'prose-note milkdown-contenu' },
      }))
      ctx.get(listenerCtx).markdownUpdated((_c, next, previous) => {
        // Un correctif de chaîne, pas de greffon : voir `callout.ts`.
        if (next !== previous) emit('update', preserverEncadres(next))
      })
    })
    .use(commonmark)
    .use(gfm)
    .use(history)
    .use(block)
    .use(listener)
    .use(fidelite)
    .use(images)
    .use(suiviPoignee)
    .use(slash((e) => (etatSlash.value = e)))
    .use(settings.value.raccourcisVscode ? raccourcisBlocs : [])
    .create()
}

function choisirInsertion(indice: number) {
  const insertion = propositions.value[indice]
  const etat = etatSlash.value
  if (!insertion || !etat || !editeur.value) return
  editeur.value.action((ctx) =>
    inserer(ctx, ctx.get(editorViewCtx), insertion, etat.depuis),
  )
  etatSlash.value = null
}

/** Arrows and Enter drive the menu; anything else goes to the editor. */
function surTouche(e: KeyboardEvent) {
  if (!etatSlash.value || !propositions.value.length) return
  if (e.key === 'ArrowDown') {
    e.preventDefault()
    surligne.value = (surligne.value + 1) % propositions.value.length
  } else if (e.key === 'ArrowUp') {
    e.preventDefault()
    surligne.value =
      (surligne.value - 1 + propositions.value.length) % propositions.value.length
  } else if (e.key === 'Enter') {
    e.preventDefault()
    choisirInsertion(surligne.value)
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
function ajouterApres() {
  const active = fournisseur?.active
  if (!active || !editeur.value) return
  editeur.value.action((ctx) => {
    const view = ctx.get(editorViewCtx)
    const paragraphe = view.state.schema.nodes.paragraph?.create()
    if (!paragraphe) return
    const after = active.$pos.pos + active.node.nodeSize
    const tr = view.state.tr.insert(after, paragraphe)
    tr.setSelection(TextSelection.near(tr.doc.resolve(after + 1)))
    view.dispatch(tr.scrollIntoView())
    ouvrirMenu(view)
  })
  fournisseur?.hide()
}

/**
 * Wikilinks and task checkboxes: both handled by delegation.
 *
 * A click lands on the `<li>` itself **only** when it fell in the marker
 * gutter — the text of the item lives inside a `<p>` child. That is what
 * separates « tick the box » from « put the caret in the text », without
 * measuring pixels.
 */
function surClic(e: MouseEvent) {
  const html = e.target as HTMLElement

  if (html.matches('li[data-checked]')) {
    e.preventDefault()
    basculerTacheEditeur(html)
    return
  }

  const cible = html.closest<HTMLElement>('[data-lien]')
  if (!cible) return
  e.preventDefault()
  emit('choose', cible.dataset.lien!)
}

/** Flips a task item's `checked` attribute, through ProseMirror. */
function basculerTacheEditeur(li: HTMLElement) {
  editeur.value?.action((ctx) => {
    const view = ctx.get(editorViewCtx)
    const pos = view.posAtDOM(li, 0)
    const $pos = view.state.doc.resolve(pos)
    for (let d = $pos.depth; d > 0; d--) {
      const node = $pos.node(d)
      if (node.type.name !== 'list_item' && node.type.name !== 'listItem') continue
      const avant = $pos.before(d)
      view.dispatch(
        view.state.tr.setNodeMarkup(avant, undefined, {
          ...node.attrs,
          checked: !node.attrs.checked,
        }),
      )
      return
    }
  })
}

onMounted(() => void monter(props.content))

// Remount only when the note changes: remounting on every keystroke would
// destroy the caret and the undo history.
watch(
  () => props.noteId,
  () => void monter(props.content),
)

onBeforeUnmount(() => {
  fournisseur?.destroy()
  void editeur.value?.destroy()
})
</script>

<template>
  <div class="relative" @keydown.capture="surTouche" @click="surClic">
    <pre
      v-if="error"
      class="mb-3 overflow-x-auto whitespace-pre-wrap rounded-md border border-erreur-bordure bg-erreur-fond p-3 text-xs text-erreur"
      >{{ t('blockEditor.echecDemarrage') }}

{{ error }}</pre>

    <p v-else-if="!pret" class="py-4 text-sm text-doux">
      {{ t('blockEditor.chargementDeLEditeur') }}
    </p>

    <div v-show="pret && !error" ref="hote" class="relative min-h-[50vh]" />

    <!--
      Poignées de bloc. Toujours présentes dans le DOM : BlockProvider les
      positionne et les masque lui-même, il lui faut un élément monté.
    -->
    <div
      ref="poignee"
      class="absolute flex items-center gap-0.5 text-faible"
      data-poignee-bloc
    >
      <button
        class="rounded px-1 text-sm leading-none hover:bg-survol hover:text-texte"
        :title="t('blockEditor.insererUnBlocEnDessous')"
        @click="ajouterApres"
      >
        +
      </button>
      <span
        draggable="true"
        class="cursor-grab rounded px-1 text-sm leading-none hover:bg-survol hover:text-texte active:cursor-grabbing"
        :title="t('blockEditor.deplacerLeBloc')"
        >⠿</span
      >
    </div>

    <ul
      v-if="etatSlash && propositions.length"
      class="fixed z-40 max-h-72 w-64 overflow-y-auto rounded-lg border border-bordure bg-surface py-1 shadow-lg"
      :style="{ top: `${etatSlash.haut + 4}px`, left: `${etatSlash.gauche}px` }"
    >
      <li v-for="(p, i) in propositions" :key="p.key">
        <button
          class="block w-full px-3 py-1.5 text-left text-sm"
          :class="i === surligne ? 'bg-survol' : 'hover:bg-survol'"
          @mouseenter="surligne = i"
          @click="choisirInsertion(i)"
        >
          {{ p.label }}
        </button>
      </li>
    </ul>
  </div>
</template>
