/**
 * Reviewing what the model found, then creating real entities.
 *
 * Nothing is created without being read: a model must not populate a vault on
 * its own. What is already attached to the meeting is shown, unticked, rather
 * than hidden — replaying an extraction should neither duplicate nor conceal.
 */
import { type App, Modal, Setting } from 'obsidian'
import type { Draft, Translator } from '../core'

export class ReviewModal extends Modal {
  constructor(
    app: App,
    t: Translator,
    drafts: Draft[],
    create: (chosen: Draft[]) => Promise<void>,
  ) {
    super(app)
    this.setTitle(t('cairn.extract.review'))
    const chosen = new Set(drafts.filter((d) => !d.already))

    for (const d of drafts) {
      const detail =
        d.genre === 'action' ? [d.due, d.assigneA].filter(Boolean).join(' · ') : d.choice
      new Setting(this.contentEl)
        .setName(`${t(`type.${d.genre}`)} — ${d.title}`)
        .setDesc(
          [detail, d.already ? t('cairn.extract.already') : '']
            .filter(Boolean)
            .join(' — '),
        )
        .addToggle((tg) =>
          tg.setValue(chosen.has(d)).onChange((on) => {
            if (on) chosen.add(d)
            else chosen.delete(d)
          }),
        )
    }

    new Setting(this.contentEl).addButton((b) =>
      b
        .setButtonText(t('cairn.extract.create'))
        .setCta()
        .onClick(async () => {
          b.setDisabled(true)
          await create(drafts.filter((d) => chosen.has(d)))
          this.close()
        }),
    )
  }
}
