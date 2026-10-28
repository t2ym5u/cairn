/**
 * @vitest-environment jsdom
 *
 * The three ways out of a panel, and the one listener that must not survive it.
 */
import { describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { createApp } from 'vue'
import { useDismiss } from './dismiss'

/** Mounts a panel holding a button, and hands back what the test needs. */
function panel() {
  const open = ref(true)
  const host = ref<HTMLElement>()

  const component = defineComponent({
    setup() {
      useDismiss(host, open, () => (open.value = false))
      return () => h('div', { ref: host }, [h('button', { id: 'inside' })])
    },
  })

  const mount = document.createElement('div')
  document.body.append(mount)
  const app = createApp(component)
  app.mount(mount)
  return { open, app, mount }
}

const pointerOn = (el: Element) =>
  el.dispatchEvent(new Event('pointerdown', { bubbles: true }))

const press = (key: string) =>
  document.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))

describe('useDismiss', () => {
  it('closes on a pointer landing outside the panel', async () => {
    const { open } = panel()
    await nextTick()
    pointerOn(document.body)
    expect(open.value).toBe(false)
  })

  it('leaves it open when the pointer lands inside', async () => {
    const { open, mount } = panel()
    await nextTick()
    pointerOn(mount.querySelector('#inside')!)
    expect(open.value).toBe(true)
  })

  it('closes on Escape, and on no other key', async () => {
    const { open } = panel()
    await nextTick()
    press('a')
    expect(open.value).toBe(true)
    press('Escape')
    expect(open.value).toBe(false)
  })

  /**
   * The reason the listeners are bound by a `watch` and not once on mount: a
   * closed panel that keeps listening is a handler run on every click of the
   * application, times the number of panels. Counted rather than reasoned
   * about — the ref alone cannot show a listener that is merely redundant.
   */
  it('takes its listeners back down when it closes', async () => {
    const added = vi.spyOn(document, 'addEventListener')
    const removed = vi.spyOn(document, 'removeEventListener')
    const { open } = panel()
    await nextTick()
    expect(added.mock.calls.length).toBeGreaterThan(0)

    open.value = false
    await nextTick()
    expect(removed.mock.calls.map((c) => c[0]).sort()).toEqual(
      added.mock.calls.map((c) => c[0]).sort(),
    )
    added.mockRestore()
    removed.mockRestore()
  })

  it('stops listening when the panel is unmounted', async () => {
    const { open, app } = panel()
    await nextTick()
    app.unmount()
    await nextTick()
    pointerOn(document.body)
    expect(open.value).toBe(true)
  })
})
