/**
 * The meeting loop, end to end (ADR-0018, plan step 1):
 * record → transcribe → extract → review → real `action` and `decision` notes.
 *
 * Each step works on the meeting note itself, so it can be resumed: record
 * today, transcribe tomorrow, extract again with another engine.
 */
import { type App, Notice, TFile } from 'obsidian'
import {
  attribute,
  type Entity,
  extractionMarkdown,
  fromDrafts,
  isMeeting,
  type Meeting,
  messageOf,
  newEntity,
  propose,
  toAttributedMarkdown,
  transcriptMarkdown,
  type Translator,
} from '../core'
import type { Journal } from '../journal'
import type { CairnSettings } from '../settings'
import type { EntityStore } from '../store'
import { availableEngines, extract } from './extract'
import { RecorderModal } from './recorder'
import { ReviewModal } from './review'
import { replaceSection, sectionText, transcribe } from './transcribe'

const TRANSCRIPT = 'Transcription'
const MINUTES = 'Compte rendu'

export class MeetingFlow {
  #app: App
  #t: Translator
  #store: EntityStore
  #settings: () => CairnSettings
  #journal: Journal

  constructor(
    app: App,
    t: Translator,
    store: EntityStore,
    settings: () => CairnSettings,
    journal: Journal,
  ) {
    this.#app = app
    this.#t = t
    this.#store = store
    this.#settings = settings
    this.#journal = journal
  }

  /** The open note, if it is a meeting; otherwise says so and returns `null`. */
  async activeMeeting(): Promise<{ file: TFile; meeting: Meeting } | null> {
    const file = this.#app.workspace.getActiveFile()
    const entity = file ? await this.#store.read(file) : null
    if (!file || !entity || !isMeeting(entity)) {
      new Notice(this.#t('cairn.meetingOnly'))
      return null
    }
    return { file, meeting: entity }
  }

  /**
   * Records onto the open meeting, or onto a new one dated today. Once saved,
   * the recording is attached and transcription starts — the next step is
   * never one the user has to remember.
   */
  async record(): Promise<void> {
    const file = this.#app.workspace.getActiveFile()
    const current = file ? await this.#store.read(file) : null
    let target = file && current && isMeeting(current) ? file : null

    new RecorderModal(this.#app, this.#t, async (audio) => {
      if (!target) {
        const title = `Réunion du ${new Date().toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })}`
        target = await this.#store.create(
          newEntity('reunion', title, this.#store.takenPaths()),
        )
        await this.#app.workspace.getLeaf(false).openFile(target)
      }
      await this.#store.update(target, (e) => ({ ...e, audio }) as Entity)
      await this.transcribe(target)
    }).open()
  }

  async transcribe(file?: TFile): Promise<void> {
    const found = file
      ? { file, meeting: await this.#store.read(file) }
      : await this.activeMeeting()
    if (!found || !isMeeting(found.meeting)) return
    const { meeting } = found
    if (!meeting.audio) {
      new Notice(this.#t('cairn.noAudio'))
      return
    }

    const notice = new Notice(this.#t('cairn.transcribe.progress', { pct: 0 }), 0)
    try {
      const audio = this.#app.vault.getAbstractFileByPath(meeting.audio)
      if (!(audio instanceof TFile)) throw new Error(meeting.audio)
      const bytes = new Uint8Array(await this.#app.vault.readBinary(audio))
      const s = this.#settings()
      const result = await transcribe(bytes, {
        model: s.whisperModel,
        spokenLang: s.spokenLanguage,
        diarisation: s.diarisation
          ? { segmentation: s.segmentationModel, embedding: s.embeddingModel }
          : undefined,
        progress: (p) =>
          notice.setMessage(
            this.#t('cairn.transcribe.progress', { pct: Math.round(p * 100) }),
          ),
      })
      await this.#store.update(found.file, (e) => ({
        ...e,
        content: replaceSection(
          e.content,
          TRANSCRIPT,
          result.turns
            ? toAttributedMarkdown(attribute(result.segments, result.turns))
            : transcriptMarkdown(result.segments),
        ),
        transcribedAt: new Date().toISOString().slice(0, 10),
      }))
      notice.hide()
      new Notice(this.#t('cairn.transcribe.done'))
      if (result.diarisationError) {
        new Notice(messageOf(result.diarisationError, this.#t), 10000)
      }
    } catch (e) {
      notice.hide()
      new Notice(messageOf(e, this.#t), 10000)
    }
  }

  async extract(): Promise<void> {
    const found = await this.activeMeeting()
    if (!found) return
    const transcript = sectionText(found.meeting.content, TRANSCRIPT)
    if (!transcript) {
      new Notice(this.#t('cairn.noTranscript'))
      return
    }

    const engines = await availableEngines()
    const wanted = this.#settings().engine
    const engine = engines.includes(wanted) ? wanted : engines[0]
    if (!engine) {
      new Notice(this.#t('cairn.extract.none'), 10000)
      return
    }

    const notice = new Notice(this.#t('cairn.extract.running', { moteur: engine }), 0)
    try {
      const extraction = await extract(transcript, engine, this.#settings().ollamaModel)
      await this.#store.update(found.file, (e) => ({
        ...e,
        content: replaceSection(e.content, MINUTES, extractionMarkdown(extraction)),
      }))
      notice.hide()

      const drafts = propose(extraction, found.meeting, await this.#store.all())
      if (!drafts.length) return
      new ReviewModal(this.#app, this.#t, drafts, async (chosen) => {
        const entities = fromDrafts(found.meeting, chosen, this.#store.takenPaths())
        for (const entity of entities) await this.#store.create(entity)
        // Logged with the ids, so « undo » can take the batch back.
        await this.#journal.log({
          kind: 'extract',
          meeting: found.meeting.id,
          created: entities.map((e) => e.id),
        })
        new Notice(this.#t('cairn.extract.created', { n: entities.length }))
      }).open()
    } catch (e) {
      notice.hide()
      new Notice(messageOf(e, this.#t), 10000)
    }
  }
}
