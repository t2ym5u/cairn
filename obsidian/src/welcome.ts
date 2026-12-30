/**
 * The welcome screen: what Cairn needs from this machine, and how to get it.
 *
 * Shown once at first launch, and on demand. Each missing piece only disables
 * its own feature (ADR-0018): no Deno means no cells, not no Cairn — so the
 * screen says what each piece is *for*, and nothing here blocks anything.
 */
import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { type App, Modal } from 'obsidian'
import type { Translator } from './core'
import { keychainKey, ollamaModels } from './meeting/extract'
import { diarisationReady, modelPath } from './meeting/transcribe'
import { searchPath } from './node/process'
import type { CairnSettings } from './settings'

export interface Check {
  /** Key of the label; `cairn.check.<id>` and `cairn.check.<id>.fix`. */
  id: string
  ok: boolean
  /** A missing optional piece is shown, not flagged. */
  optional?: boolean
}

/** What the checks ask of the machine — injected, so the list is testable. */
export interface Probe {
  program: (name: string) => boolean
  file: (path: string) => boolean
  blackHole: () => boolean
  ollama: () => Promise<boolean>
  claudeKey: () => Promise<boolean>
  plugin: (id: string) => boolean
}

export async function checks(probe: Probe, s: CairnSettings): Promise<Check[]> {
  const [ollama, claude] = await Promise.all([probe.ollama(), probe.claudeKey()])
  const list: Check[] = [
    { id: 'tasknotes', ok: probe.plugin('tasknotes') },
    { id: 'whisper', ok: probe.program('whisper-cli') },
    { id: 'whisperModel', ok: probe.file(modelPath(s.whisperModel)) },
    // One engine is enough to extract; both are only a choice.
    { id: 'extraction', ok: ollama || claude },
    { id: 'deno', ok: probe.program('deno') },
    { id: 'blackhole', ok: probe.blackHole(), optional: true },
  ]
  if (s.diarisation) {
    list.push({
      id: 'sherpa',
      ok: probe.program('sherpa-onnx-offline-speaker-diarization'),
    })
    list.push({
      id: 'sherpaModels',
      ok: diarisationReady({
        segmentation: s.segmentationModel,
        embedding: s.embeddingModel,
      }),
    })
  }
  return list
}

const HAL = '/Library/Audio/Plug-Ins/HAL'

export const machineProbe = (app: App): Probe => ({
  program: (name) =>
    searchPath()
      .split(':')
      .some((dir) => existsSync(join(dir, name))),
  file: existsSync,
  blackHole: () => {
    try {
      return readdirSync(HAL).some((f) => /^blackhole/i.test(f))
    } catch {
      return false
    }
  },
  ollama: async () => (await ollamaModels()).length > 0,
  claudeKey: async () => (await keychainKey()) !== null,
  // Not in the public API; read defensively, and « unknown » counts as absent.
  plugin: (id) =>
    (
      app as unknown as { plugins?: { enabledPlugins?: Set<string> } }
    ).plugins?.enabledPlugins?.has(id) ?? false,
})

export class WelcomeModal extends Modal {
  constructor(app: App, t: Translator, list: Check[]) {
    super(app)
    this.setTitle(t('cairn.welcome.title'))
    this.contentEl.createEl('p', { text: t('cairn.welcome.intro'), cls: 'cairn-muted' })
    const ul = this.contentEl.createEl('ul', { cls: 'cairn-checks' })
    for (const c of list) {
      const li = ul.createEl('li', {
        cls: c.ok ? 'is-ok' : c.optional ? 'is-optional' : 'is-missing',
      })
      li.createSpan({
        text: c.ok ? '✓' : c.optional ? '○' : '✗',
        cls: 'cairn-check-mark',
      })
      const body = li.createDiv()
      body.createDiv({ text: t(`cairn.check.${c.id}`) })
      if (!c.ok)
        body.createDiv({ text: t(`cairn.check.${c.id}.fix`), cls: 'cairn-muted' })
    }
  }
}
