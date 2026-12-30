/**
 * Recording a meeting: microphone, and system audio through BlackHole.
 *
 * The capture itself is the application's `AudioCapture`, unchanged — it is
 * plain `getUserMedia` and `MediaRecorder`, which Obsidian's Electron has just
 * as a webview does. Several inputs are mixed: that is how a call is caught
 * whole, both sides of it.
 */
import { type App, Modal, Notice, Setting } from 'obsidian'
import { AudioCapture, messageOf, type Translator } from '../core'

export type Saved = (path: string) => Promise<void>

export class RecorderModal extends Modal {
  #capture: AudioCapture
  #t: Translator
  #saved: Saved
  #timer = 0
  #chosen = new Set<string>()

  constructor(app: App, t: Translator, saved: Saved) {
    super(app)
    this.#t = t
    this.#saved = saved
    this.#capture = new AudioCapture(async (path, bytes) => {
      const folder = path.split('/').slice(0, -1).join('/')
      if (folder && !app.vault.getAbstractFileByPath(folder))
        await app.vault.createFolder(folder)
      await app.vault.createBinary(path, bytes.slice().buffer)
      return path
    })
    this.setTitle(t('cairn.record'))
  }

  async onOpen(): Promise<void> {
    const t = this.#t
    const { contentEl } = this
    contentEl.createEl('p', {
      text: t('cairn.record.consent'),
      cls: 'setting-item-description',
    })
    contentEl.createEl('h4', { text: t('cairn.record.devices') })

    try {
      const devices = await this.#capture.devices()
      for (const d of devices) {
        // The microphone by default, plus system audio when it is there.
        if (d.sonSysteme || this.#chosen.size === 0) this.#chosen.add(d.id)
        new Setting(contentEl)
          .setName(d.name)
          .setDesc(d.sonSysteme ? t('cairn.record.system') : '')
          .addToggle((tg) =>
            tg.setValue(this.#chosen.has(d.id)).onChange((on) => {
              if (on) this.#chosen.add(d.id)
              else this.#chosen.delete(d.id)
            }),
          )
      }
    } catch (e) {
      contentEl.createEl('p', { text: messageOf(e, t), cls: 'mod-warning' })
      return
    }

    const meter = contentEl.createDiv({ cls: 'cairn-meter' })
    const level = meter.createDiv({ cls: 'cairn-meter-level' })
    const clock = contentEl.createEl('p', { cls: 'cairn-clock', text: '0:00' })

    const action = new Setting(contentEl)
    action.addButton((b) => {
      b.setButtonText(t('cairn.record.start'))
        .setCta()
        .onClick(async () => {
          try {
            if (!this.#capture.state().enCours) {
              await this.#capture.start([...this.#chosen])
              b.setButtonText(t('cairn.record.stop')).setWarning()
              this.#timer = window.setInterval(() => {
                const s = this.#capture.state()
                level.style.width = `${Math.round(s.level * 100)}%`
                const sec = Math.floor(s.duration)
                clock.setText(
                  `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`,
                )
              }, 100)
            } else {
              window.clearInterval(this.#timer)
              b.setDisabled(true)
              const path = await this.#capture.stop()
              new Notice(t('cairn.record.saved', { path }))
              this.close()
              await this.#saved(path)
            }
          } catch (e) {
            new Notice(messageOf(e, t), 8000)
          }
        })
    })
  }

  onClose(): void {
    window.clearInterval(this.#timer)
    // Closing the window mid-recording keeps what was captured, rather than
    // losing an hour of meeting to a stray Escape.
    if (this.#capture.state().enCours) {
      void this.#capture
        .stop()
        .then(this.#saved, (e) => new Notice(messageOf(e, this.#t), 8000))
    }
    this.contentEl.empty()
  }
}
