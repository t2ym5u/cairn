/**
 * Runnable cells in a note (ADR-0003): every ` ```ts ` and ` ```js ` block,
 * and ` ```sh run ` for the allowed commands.
 *
 * A TypeScript or JavaScript block runs as it is written, as with the Execute
 * Code plugin: in Deno with nothing granted, running one is harmless, and
 * asking for a `run` word was a step people did not guess. The application's
 * ` ```ts run ` still works here. A shell block keeps its `run`: a note quotes
 * shell lines far more often than it means to launch them.
 *
 * Obsidian hands a code-block processor the language only, not the rest of
 * the fence line, so the plugin claims `ts`, `js` and `sh` and reads the line
 * itself. What it does not run is rendered back as ordinary highlighted code,
 * under the language's long name — `typescript`, `javascript`, `bash` — which
 * no processor claims, so the round trip ends there. Those long names are
 * therefore the way to show code without a button.
 *
 * TypeScript and JavaScript go to Deno with every permission denied: the cell
 * touches neither disk nor network. Its output is written back into the note
 * as a ` ```sortie ` block, which is what makes it survive a restart.
 */
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  type App,
  type Component,
  type MarkdownPostProcessorContext,
  MarkdownRenderer,
  Notice,
  TFile,
} from 'obsidian'
import { firstRefused, parseCommands } from './commands'
import {
  claimsCell,
  DisplayableError,
  insertOutput,
  isAggregate,
  mergeVariables,
  messageOf,
  parseCell,
  preamble,
  readEmitted,
  type Translator,
} from './core'
import { isMissingProgram, run } from './node/process'
import { aggregate, search } from './query'
import type { CairnSettings } from './settings'
import type { EntityStore } from './store'

const LONG_NAME: Record<string, string> = {
  ts: 'typescript',
  js: 'javascript',
  sh: 'bash',
}

export const CLAIMED_LANGUAGES = Object.keys(LONG_NAME)

/** `ts`, `js`, with or without the application's `run`; any other word keeps it plain code. */
export const isCodeCell = (info: string): boolean =>
  /^(ts|js)$/i.test(info.trim()) || claimsCell(info)

/** The fence's info string — `ts run` — read from the note, since Obsidian only passes `ts`. */
function infoOf(
  el: HTMLElement,
  ctx: MarkdownPostProcessorContext,
): { info: string; end: number } | null {
  const section = ctx.getSectionInfo(el)
  if (!section) return null
  const lines = section.text.split('\n')
  const info = lines[section.lineStart]?.replace(/^\s*(`{3,}|~{3,})/, '').trim()
  return info === undefined ? null : { info, end: section.lineEnd }
}

/** Offset just past the closing fence on line `lineEnd` — where `insertOutput` writes. */
export const offsetAfterLine = (text: string, lineEnd: number): number =>
  text
    .split('\n')
    .slice(0, lineEnd + 1)
    .reduce((n, l) => n + l.length + 1, 0) - 1

/** Runs TypeScript or JavaScript in Deno, from a throwaway file. */
export async function runDeno(code: string): Promise<{ stdout: string; stderr: string }> {
  const folder = await mkdtemp(join(tmpdir(), 'cairn-cell-'))
  const path = join(folder, 'cellule.ts')
  try {
    await writeFile(path, code)
    // `--no-prompt`: a permission request fails instead of asking. Deno
    // denies everything by default, so the cell reaches no file and no host.
    return await run('deno', ['run', '--no-prompt', '--quiet', path])
  } catch (e) {
    if (isMissingProgram(e))
      throw new DisplayableError('error.denoNotFound', { detail: String(e) })
    throw e
  } finally {
    await rm(folder, { recursive: true, force: true })
  }
}

export class Cells {
  #app: App
  #t: Translator
  #store: EntityStore
  #settings: () => CairnSettings
  #vaultRoot: () => string
  /** What cells computed (`vars.x = …`), per note, for as long as Obsidian is open. */
  #runVariables = new Map<string, Record<string, unknown>>()

  constructor(
    app: App,
    t: Translator,
    store: EntityStore,
    settings: () => CairnSettings,
    vaultRoot: () => string,
  ) {
    this.#app = app
    this.#t = t
    this.#store = store
    this.#settings = settings
    this.#vaultRoot = vaultRoot
  }

  processor(language: string) {
    return async (
      source: string,
      el: HTMLElement,
      ctx: MarkdownPostProcessorContext,
    ): Promise<void> => {
      const found = infoOf(el, ctx)
      const runnable =
        found &&
        (language === 'sh' ? /^sh\s+run$/i.test(found.info) : isCodeCell(found.info))
      if (!runnable || !found) {
        // Not a cell: render it back as the plain code it is.
        await MarkdownRenderer.render(
          this.#app,
          `\`\`\`${LONG_NAME[language]}\n${source}\n\`\`\``,
          el,
          ctx.sourcePath,
          ctx as unknown as Component,
        )
        return
      }
      this.#renderCell(language, found.info, source, el, ctx)
    }
  }

  #renderCell(
    language: string,
    info: string,
    source: string,
    el: HTMLElement,
    ctx: MarkdownPostProcessorContext,
  ) {
    const t = this.#t
    const box = el.createDiv({ cls: 'cairn-cell' })
    const bar = box.createDiv({ cls: 'cairn-cell-bar' })
    bar.createSpan({ text: language, cls: 'cairn-cell-lang' })
    const button = bar.createEl('button', { text: t('cairn.cell.run'), cls: 'mod-cta' })
    void MarkdownRenderer.render(
      this.#app,
      `\`\`\`${LONG_NAME[language]}\n${source}\n\`\`\``,
      box.createDiv(),
      ctx.sourcePath,
      ctx as unknown as Component,
    )

    button.addEventListener('click', async () => {
      button.disabled = true
      button.setText(t('cairn.cell.running'))
      try {
        const output =
          language === 'sh'
            ? await this.#runCommands(source)
            : await this.#runCode(info, source, ctx.sourcePath)
        if (output.trim()) await this.#writeOutput(el, ctx, output)
      } catch (e) {
        new Notice(messageOf(e, t), 8000)
      } finally {
        button.disabled = false
        button.setText(t('cairn.cell.run'))
      }
    })
  }

  async #runCode(info: string, source: string, notePath: string): Promise<string> {
    const cell = parseCell(info, source, 0)
    // Queries declared at the head of the cell run first; their answers reach
    // the code as the `hub` constant. The cell itself still touches nothing.
    const hub: Record<string, unknown> = {}
    if (Object.keys(cell.queries).length) {
      const entities = await this.#store.all()
      for (const [name, criterion] of Object.entries(cell.queries)) {
        hub[name] = isAggregate(criterion)
          ? aggregate(entities, criterion)
          : search(entities, criterion)
      }
    }

    const file = this.#app.vault.getAbstractFileByPath(notePath)
    const note = file instanceof TFile ? await this.#store.read(file) : undefined
    const vars = mergeVariables(
      this.#settings().vaultVariables,
      note?.variables,
      this.#runVariables.get(notePath),
    )

    const r = await runDeno(preamble(hub, vars) + cell.code)
    // Values a cell hands on travel on stdout; they are taken out before
    // anything is written back into the note.
    const emitted = readEmitted(r.stdout)
    if (Object.keys(emitted.variables).length) {
      this.#runVariables.set(notePath, {
        ...this.#runVariables.get(notePath),
        ...emitted.variables,
      })
    }
    return [emitted.text, r.stderr].filter((x) => x.trim()).join('\n')
  }

  async #runCommands(source: string): Promise<string> {
    const lines = parseCommands(source)
    const allowed = this.#settings().commands
    const refused = firstRefused(lines, allowed)
    if (refused)
      throw new Error(
        this.#t('cairn.command.refused', { cmd: refused, liste: allowed.join(', ') }),
      )
    return runCommandLines(lines, this.#vaultRoot())
  }

  async #writeOutput(
    el: HTMLElement,
    ctx: MarkdownPostProcessorContext,
    output: string,
  ): Promise<void> {
    const section = ctx.getSectionInfo(el)
    const file = this.#app.vault.getAbstractFileByPath(ctx.sourcePath)
    if (!section || !(file instanceof TFile)) return
    const fence = section.text.split('\n')[section.lineStart]
    await this.#app.vault.process(file, (text) => {
      // The note may have moved under us since the render: only write if the
      // fence is still where the section says it is.
      if (text.split('\n')[section.lineStart] !== fence) return text
      return insertOutput(text, offsetAfterLine(text, section.lineEnd), output)
    })
  }
}

/** Runs each allowed line in turn, from the vault root; returns what they printed. */
export async function runCommandLines(
  lines: ReturnType<typeof parseCommands>,
  cwd: string,
): Promise<string> {
  const printed: string[] = []
  for (const l of lines) {
    try {
      const r = await run(l.program, l.args, { cwd })
      printed.push(...[r.stdout, r.stderr].filter((x) => x.trim()))
      if (r.code !== 0) printed.push(`${l.program} → code ${r.code}`)
    } catch (e) {
      printed.push(isMissingProgram(e) ? `${l.program} : introuvable` : String(e))
    }
  }
  return printed.join('\n')
}
