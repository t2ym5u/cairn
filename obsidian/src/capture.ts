/**
 * Quick capture: write an idea down without deciding where it goes.
 *
 * Capture itself is never refused (the review's « languishing captures » is
 * where the pressure comes, afterwards). From inside Obsidian, a command; from
 * outside, `obsidian://cairn-capture?text=…`, which Raycast, Alfred or a macOS
 * Shortcut can call on a global key — the application's global shortcut,
 * without a second window to keep alive.
 */
import { type App, Modal, Notice } from 'obsidian'
import { CAPTURE_FOLDER, captureNote, messageOf, type Translator } from './core'
import type { EntityStore } from './store'

export async function capture(
  store: EntityStore,
  t: Translator,
  text: string,
): Promise<boolean> {
  const note = captureNote(text, store.takenPaths())
  if (!note) return false
  try {
    await store.create(note)
    new Notice(t('quickCapture.filed', { folder: CAPTURE_FOLDER }))
    return true
  } catch (e) {
    new Notice(messageOf(e, t), 8000)
    return false
  }
}

export class CaptureModal extends Modal {
  constructor(app: App, t: Translator, store: EntityStore) {
    super(app)
    this.setTitle(t('quickCapture.label'))
    const area = this.contentEl.createEl('textarea', {
      cls: 'cairn-capture',
      attr: { placeholder: t('quickCapture.placeholder'), rows: '4' },
    })
    // Enter captures, Shift+Enter breaks the line — as in the application.
    area.addEventListener('keydown', async (e) => {
      if (e.key !== 'Enter' || e.shiftKey || e.isComposing) return
      e.preventDefault()
      if (await capture(store, t, area.value)) this.close()
    })
    window.setTimeout(() => area.focus(), 0)
  }
}
