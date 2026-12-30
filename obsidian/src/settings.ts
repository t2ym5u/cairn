/**
 * The plugin's settings — few on purpose (ADR-0018, « peu de réglages »).
 *
 * Obsidian already offers a thousand ways to arrange things; Cairn adds the
 * ones its own features cannot do without, and nothing about appearance.
 */
import { type App, PluginSettingTab, Setting } from 'obsidian'
import { DEFAULT_COMMANDS } from './commands'
import type { Translator } from './core'
import type CairnPlugin from './main'

export interface CairnSettings {
  /** Active subjects allowed before « new subject » asks to pause one. */
  projectLimit: number
  /** Path to a ggml model; empty means `~/.cache/whisper/ggml-tiny.bin`. */
  whisperModel: string
  spokenLanguage: string
  engine: 'ollama' | 'claude'
  ollamaModel: string
  /** Programs a `sh` cell or the palette may launch. */
  commands: string[]
  /** Variables handed to every cell, as `vars` (the note's own win). */
  vaultVariables: Record<string, unknown>
  /** Identify speakers in a transcript, with sherpa-onnx. */
  diarisation: boolean
  segmentationModel: string
  embeddingModel: string
  /** Ollama model for search by meaning. Changing it invalidates every vector. */
  semanticModel: string
  /** Whether the welcome screen has been shown once. */
  welcomed: boolean
  /** ISO day of the last finished review; empty if there never was one. */
  lastReview: string
  /** Days between reviews. */
  reviewCadence: number
}

export const DEFAULTS: CairnSettings = {
  projectLimit: 5,
  whisperModel: '',
  spokenLanguage: 'fr',
  engine: 'ollama',
  ollamaModel: 'qwen3:8b',
  commands: DEFAULT_COMMANDS,
  vaultVariables: {},
  lastReview: '',
  reviewCadence: 7,
  diarisation: false,
  segmentationModel: '',
  embeddingModel: '',
  semanticModel: 'nomic-embed-text',
  welcomed: false,
}

/** Whatever was saved, made whole: an unknown or missing value falls back to the default. */
export function normalise(raw: unknown): CairnSettings {
  const r = (typeof raw === 'object' && raw !== null ? raw : {}) as Partial<CairnSettings>
  const limit = Number(r.projectLimit)
  return {
    projectLimit:
      Number.isInteger(limit) && limit >= 1 && limit <= 100
        ? limit
        : DEFAULTS.projectLimit,
    whisperModel:
      typeof r.whisperModel === 'string' ? r.whisperModel : DEFAULTS.whisperModel,
    spokenLanguage:
      typeof r.spokenLanguage === 'string' && /^[a-z]{2}$/.test(r.spokenLanguage)
        ? r.spokenLanguage
        : DEFAULTS.spokenLanguage,
    engine: r.engine === 'claude' ? 'claude' : 'ollama',
    ollamaModel:
      typeof r.ollamaModel === 'string' && r.ollamaModel
        ? r.ollamaModel
        : DEFAULTS.ollamaModel,
    commands: Array.isArray(r.commands)
      ? r.commands.filter((c) => typeof c === 'string')
      : DEFAULTS.commands,
    vaultVariables:
      typeof r.vaultVariables === 'object' &&
      r.vaultVariables !== null &&
      !Array.isArray(r.vaultVariables)
        ? r.vaultVariables
        : {},
    lastReview:
      typeof r.lastReview === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.lastReview)
        ? r.lastReview
        : '',
    reviewCadence:
      Number.isInteger(Number(r.reviewCadence)) &&
      Number(r.reviewCadence) >= 1 &&
      Number(r.reviewCadence) <= 90
        ? Number(r.reviewCadence)
        : DEFAULTS.reviewCadence,
    diarisation: r.diarisation === true,
    segmentationModel: typeof r.segmentationModel === 'string' ? r.segmentationModel : '',
    embeddingModel: typeof r.embeddingModel === 'string' ? r.embeddingModel : '',
    semanticModel:
      typeof r.semanticModel === 'string' && r.semanticModel.trim()
        ? r.semanticModel.trim()
        : DEFAULTS.semanticModel,
    welcomed: r.welcomed === true,
  }
}

export class CairnSettingTab extends PluginSettingTab {
  #plugin: CairnPlugin
  #t: Translator

  constructor(app: App, plugin: CairnPlugin, t: Translator) {
    super(app, plugin)
    this.#plugin = plugin
    this.#t = t
  }

  display(): void {
    const { containerEl } = this
    const t = this.#t
    const s = this.#plugin.config
    const save = () => this.#plugin.saveSettings()
    containerEl.empty()

    new Setting(containerEl)
      .setName(t('cairn.settings.projectLimit'))
      .setDesc(t('cairn.settings.projectLimit.hint'))
      .addSlider((sl) =>
        sl
          .setLimits(1, 100, 1)
          .setValue(s.projectLimit)
          .setDynamicTooltip()
          .onChange(async (v) => {
            s.projectLimit = v
            await save()
          }),
      )

    new Setting(containerEl).setName(t('cairn.settings.reviewCadence')).addSlider((sl) =>
      sl
        .setLimits(1, 30, 1)
        .setValue(s.reviewCadence)
        .setDynamicTooltip()
        .onChange(async (v) => {
          s.reviewCadence = v
          await save()
        }),
    )

    new Setting(containerEl).setName(t('cairn.settings.whisperModel')).addText((x) =>
      x
        .setPlaceholder('~/.cache/whisper/ggml-tiny.bin')
        .setValue(s.whisperModel)
        .onChange(async (v) => {
          s.whisperModel = v.trim()
          await save()
        }),
    )

    new Setting(containerEl)
      .setName(t('settings.identifySpeakers'))
      .setDesc(t('cairn.settings.diarisation.hint'))
      .addToggle((tg) =>
        tg.setValue(s.diarisation).onChange(async (v) => {
          s.diarisation = v
          await save()
          this.display()
        }),
      )
    if (s.diarisation) {
      new Setting(containerEl).setName(t('settings.segmentationModel')).addText((x) =>
        x.setValue(s.segmentationModel).onChange(async (v) => {
          s.segmentationModel = v.trim()
          await save()
        }),
      )
      new Setting(containerEl).setName(t('settings.embeddingModel')).addText((x) =>
        x.setValue(s.embeddingModel).onChange(async (v) => {
          s.embeddingModel = v.trim()
          await save()
        }),
      )
    }

    new Setting(containerEl).setName(t('cairn.settings.language')).addDropdown((d) =>
      d
        .addOptions({ fr: 'Français', en: 'English', de: 'Deutsch', es: 'Español' })
        .setValue(s.spokenLanguage)
        .onChange(async (v) => {
          s.spokenLanguage = v
          await save()
        }),
    )

    new Setting(containerEl).setName(t('cairn.settings.engine')).addDropdown((d) =>
      d
        // Product names, not words: they are not translated.
        .addOptions({ ollama: 'Ollama (local)', claude: 'Claude (API)' })
        .setValue(s.engine)
        .onChange(async (v) => {
          s.engine = v === 'claude' ? 'claude' : 'ollama'
          await save()
        }),
    )

    new Setting(containerEl).setName(t('cairn.settings.ollamaModel')).addText((x) =>
      x.setValue(s.ollamaModel).onChange(async (v) => {
        s.ollamaModel = v.trim() || DEFAULTS.ollamaModel
        await save()
      }),
    )

    new Setting(containerEl).setName(t('semantic.model')).addText((x) =>
      x.setValue(s.semanticModel).onChange(async (v) => {
        s.semanticModel = v.trim() || DEFAULTS.semanticModel
        await save()
      }),
    )

    new Setting(containerEl)
      .setName(t('cairn.settings.commands'))
      .setDesc(t('cairn.settings.commands.hint'))
      .addText((x) =>
        x.setValue(s.commands.join(', ')).onChange(async (v) => {
          s.commands = v
            .split(',')
            .map((c) => c.trim())
            .filter(Boolean)
          await save()
        }),
      )
  }
}
