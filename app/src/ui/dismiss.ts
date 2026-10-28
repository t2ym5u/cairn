/**
 * Closing a panel the way every panel closes: Escape, or a click beside it.
 *
 * « Aller à » did both from the start — it is a modal, and a modal that could
 * not be left would be unusable. The panels hanging off the toolbar did
 * neither: the new note, the vaults, the recorder and the sidebar's view
 * chooser closed only by pressing the same button a second time. Two could
 * therefore be open at once, overlapping, and clicking into the page behind
 * left them hanging over it.
 *
 * Bubbling rather than capture, and nothing stopped: a field inside the panel
 * keeps its own Escape — the tag being renamed still cancels its edit — and
 * the panel closes with it. One key, one outcome.
 */
import { onBeforeUnmount, watch, type Ref } from 'vue'

/**
 * `host` is the panel's root — the trigger button included, so that pressing
 * it to close does not read as a click from outside. It is declared by the
 * component rather than returned from here, because a template `ref="host"`
 * resolves against a `ref()` the compiler can see as one.
 */
export function useDismiss(
  host: Ref<HTMLElement | undefined>,
  open: Ref<boolean>,
  close: () => void,
): void {
  const onPointer = (e: Event) => {
    if (!host.value?.contains(e.target as Node)) close()
  }

  const onKey = (e: Event) => {
    if ((e as KeyboardEvent).key === 'Escape') close()
  }

  const listen = (on: boolean) => {
    const bind = on
      ? document.addEventListener.bind(document)
      : document.removeEventListener.bind(document)
    bind('pointerdown', onPointer)
    bind('keydown', onKey)
  }

  // Bound while the panel is open and no longer: a document-wide listener
  // left on by four closed panels is four handlers run on every click.
  // `immediate` so a panel that renders already open is covered too, rather
  // than only one that is opened after the fact.
  watch(open, listen, { immediate: true })
  onBeforeUnmount(() => listen(false))
}
