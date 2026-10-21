<script setup lang="ts">
import { defaultValueCtx, Editor, editorViewCtx, editorViewOptionsCtx, rootCtx } from '@milkdown/core'
import { block, BlockProvider } from '@milkdown/plugin-block'
import { history } from '@milkdown/plugin-history'
import { listener, listenerCtx } from '@milkdown/plugin-listener'
import { commonmark } from '@milkdown/preset-commonmark'
import { TextSelection } from '@milkdown/prose/state'
import { gfm } from '@milkdown/preset-gfm'
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { raccourcisBlocs } from './milkdown/commandes-blocs'
import { fidelite } from './milkdown/fidelite'
import { inserer } from './milkdown/inserer'
import { filtrer, insertionsDeModeles } from './milkdown/insertions'
import { slash, type EtatSlash } from './milkdown/slash'
import { useReglages } from './reglages-contexte'

const props = defineProps<{
  content: string
  cle: string
  blocs?: { id: string; nom: string; content: string }[]
}>()
const emit = defineEmits<{ maj: [content: string]; choisir: [cible: string] }>()

const reglages = useReglages()
const hote = ref<HTMLElement>()
const editeur = shallowRef<Editor>()
const erreur = ref<string>()
const pret = ref(false)
const poignee = ref<HTMLElement>()
let fournisseur: BlockProvider | undefined
const etatSlash = ref<EtatSlash | null>(null)
const surligne = ref(0)

const propositions = computed(() =>
  etatSlash.value
    ? filtrer(etatSlash.value.filtre, insertionsDeModeles(props.blocs ?? []))
    : [],
)
watch(propositions, () => (surligne.value = 0))

async function monter(content: string) {
  pret.value = false
  erreur.value = undefined
  fournisseur?.destroy()
  fournisseur = undefined
  try {
    await editeur.value?.destroy()
  } catch {
    // Une destruction en échec ne doit pas empêcher le remontage.
  }
  etatSlash.value = null
  try {
    editeur.value = await creer(content)
    // Les poignées de bloc se positionnent sur le bloc survolé : il faut un
    // élément déjà monté à leur confier.
    editeur.value.action((ctx) => {
      fournisseur = new BlockProvider({ ctx, content: poignee.value! })
    })
    pret.value = true
  } catch (e) {
    // Sans ce relais, un échec laisserait une zone vide et muette.
    erreur.value = e instanceof Error ? `${e.message}\n${e.stack ?? ''}` : String(e)
  }
}

function creer(content: string) {
  return Editor.make()
    .config((ctx) => {
      ctx.set(rootCtx, hote.value!)
      ctx.set(defaultValueCtx, content)
      ctx.update(editorViewOptionsCtx, (p) => ({
        ...p,
        attributes: { class: 'prose-note milkdown-contenu' },
      }))
      ctx.get(listenerCtx).markdownUpdated((_c, suivant, precedent) => {
        if (suivant !== precedent) emit('maj', suivant)
      })
    })
    .use(commonmark)
    .use(gfm)
    .use(history)
    .use(block)
    .use(listener)
    .use(fidelite)
    .use(slash((e) => (etatSlash.value = e)))
    .use(reglages.value.raccourcisVscode ? raccourcisBlocs : [])
    .create()
}

function choisirInsertion(indice: number) {
  const insertion = propositions.value[indice]
  const etat = etatSlash.value
  if (!insertion || !etat || !editeur.value) return
  editeur.value.action((ctx) => inserer(ctx, ctx.get(editorViewCtx), insertion, etat.depuis))
  etatSlash.value = null
}

/** Flèches et Entrée pilotent le menu ; sinon la frappe va à l'éditeur. */
function surTouche(e: KeyboardEvent) {
  if (!etatSlash.value || !propositions.value.length) return
  if (e.key === 'ArrowDown') {
    e.preventDefault()
    surligne.value = (surligne.value + 1) % propositions.value.length
  } else if (e.key === 'ArrowUp') {
    e.preventDefault()
    surligne.value = (surligne.value - 1 + propositions.value.length) % propositions.value.length
  } else if (e.key === 'Enter') {
    e.preventDefault()
    choisirInsertion(surligne.value)
  }
}

/** Insère un paragraphe vide après le bloc survolé et y place le curseur. */
function ajouterApres() {
  const actif = fournisseur?.active
  if (!actif || !editeur.value) return
  editeur.value.action((ctx) => {
    const view = ctx.get(editorViewCtx)
    const paragraphe = view.state.schema.nodes.paragraph?.create()
    if (!paragraphe) return
    const apres = actif.$pos.pos + actif.node.nodeSize
    const tr = view.state.tr.insert(apres, paragraphe)
    tr.setSelection(TextSelection.near(tr.doc.resolve(apres + 1)))
    view.dispatch(tr.scrollIntoView())
    view.focus()
  })
  fournisseur?.hide()
}

/** Les wikilinks sont des nœuds rendus en `<a data-lien>` : clic par délégation. */
function surClic(e: MouseEvent) {
  const cible = (e.target as HTMLElement).closest<HTMLElement>('[data-lien]')
  if (!cible) return
  e.preventDefault()
  emit('choisir', cible.dataset.lien!)
}

onMounted(() => void monter(props.contenu))

// Remonter seulement sur changement de note : remonter à chaque frappe
// détruirait le curseur et l'historique d'annulation.
watch(() => props.cle, () => void monter(props.contenu))

onBeforeUnmount(() => {
  fournisseur?.destroy()
  void editeur.value?.destroy()
})
</script>

<template>
  <div class="relative" @keydown.capture="surTouche" @click="surClic">
    <pre
      v-if="erreur"
      class="mb-3 overflow-x-auto whitespace-pre-wrap rounded-md border border-erreur-bordure bg-erreur-fond p-3 text-xs text-erreur"
    >L'éditeur par blocs n'a pas pu démarrer. Bascule sur « Source » en attendant.

{{ erreur }}</pre>

    <p v-else-if="!pret" class="py-4 text-sm text-doux">Chargement de l'éditeur…</p>

    <div v-show="pret && !erreur" ref="hote" class="min-h-[50vh]" />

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
        title="Insérer un bloc en dessous"
        @click="ajouterApres"
      >+</button>
      <span
        draggable="true"
        class="cursor-grab rounded px-1 text-sm leading-none hover:bg-survol hover:text-texte active:cursor-grabbing"
        title="Déplacer le bloc"
      >⠿</span>
    </div>

    <ul
      v-if="etatSlash && propositions.length"
      class="fixed z-40 max-h-72 w-64 overflow-y-auto rounded-lg border border-bordure bg-surface py-1 shadow-lg"
      :style="{ top: `${etatSlash.haut + 4}px`, left: `${etatSlash.gauche}px` }"
    >
      <li v-for="(p, i) in propositions" :key="p.cle">
        <button
          class="block w-full px-3 py-1.5 text-left text-sm"
          :class="i === surligne ? 'bg-survol' : 'hover:bg-survol'"
          @mouseenter="surligne = i"
          @click="choisirInsertion(i)"
        >{{ p.libelle }}</button>
      </li>
    </ul>
  </div>
</template>
