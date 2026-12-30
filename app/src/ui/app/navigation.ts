/**
 * Where one has been — one trail for the window, views and notes together.
 *
 * Deliberately **not** one trail per tab, as a browser would. Here a tab
 * holds a note and nothing else, while « Tableau de bord → une action →
 * Revue » is one continuous movement; splitting it would leave the views,
 * which are half the journey, with no history at all.
 */
import { computed, ref } from 'vue'
import {
  at,
  back,
  canGoBack,
  canGoForward,
  forward,
  go,
  start,
  type Place,
  type Trail,
} from '../../domain/history'

/**
 * @param land applies a place **without** recording it — which is all back and
 *   forward do.
 */
export function useNavigation(land: (p: Place) => void) {
  const trail = ref<Trail>(start({ kind: 'view', view: 'tableau' }))

  const atStart = computed(() => !canGoBack(trail.value))
  const atEnd = computed(() => !canGoForward(trail.value))

  function goBack() {
    if (atStart.value) return
    trail.value = back(trail.value)
    land(at(trail.value))
  }

  function goForward() {
    if (atEnd.value) return
    trail.value = forward(trail.value)
    land(at(trail.value))
  }

  /** Records a place one has arrived at by any other means than the two buttons. */
  function record(p: Place) {
    trail.value = go(trail.value, p)
  }

  return { trail, atStart, atEnd, goBack, goForward, record }
}
