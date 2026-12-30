/**
 * Running external programs: Deno, whisper-cli, `security`, and the commands
 * a `sh` cell names.
 *
 * Always `spawn` with an argument list, never a shell: a cell's text or a file
 * name is never parsed by `/bin/sh`, so nothing in it can chain a second
 * command.
 *
 * An application launched from the Dock does not inherit the terminal's PATH.
 * Homebrew's folders are added by hand, otherwise `deno` and `whisper-cli` —
 * installed and working in a terminal — would be « not found » in Obsidian.
 */
import { spawn } from 'node:child_process'
import { homedir } from 'node:os'
import { join } from 'node:path'

const EXTRA_PATH = [
  '/opt/homebrew/bin',
  '/usr/local/bin',
  join(homedir(), '.deno', 'bin'),
]

export const searchPath = (current = process.env.PATH ?? ''): string =>
  [...new Set([...current.split(':').filter(Boolean), ...EXTRA_PATH])].join(':')

/** `~/x` → the home folder; anything else is left alone. */
export const expandHome = (path: string): string =>
  path === '~' ? homedir() : path.startsWith('~/') ? join(homedir(), path.slice(2)) : path

export interface RunResult {
  stdout: string
  stderr: string
  code: number
  /** Wall-clock run time, in milliseconds. */
  duration: number
}

export interface RunOptions {
  cwd?: string
  /** Called with each chunk of standard output, as it arrives. */
  onStdout?: (chunk: string) => void
  /** Leave the process running on its own: for `open`, `code`, which return at once anyway. */
  detached?: boolean
}

/** Rejects with the spawn error itself when the program does not exist (`ENOENT`). */
export function run(
  program: string,
  args: string[],
  options: RunOptions = {},
): Promise<RunResult> {
  const start = performance.now()
  return new Promise((resolve, reject) => {
    const child = spawn(program, args, {
      cwd: options.cwd,
      env: { ...process.env, PATH: searchPath() },
      detached: options.detached,
    })
    let stdout = ''
    let stderr = ''
    child.stdout.setEncoding('utf8')
    child.stderr.setEncoding('utf8')
    child.stdout.on('data', (chunk: string) => {
      stdout += chunk
      options.onStdout?.(chunk)
    })
    child.stderr.on('data', (chunk: string) => {
      stderr += chunk
    })
    child.on('error', reject)
    child.on('close', (code) =>
      resolve({
        stdout,
        stderr,
        code: code ?? -1,
        duration: Math.round(performance.now() - start),
      }),
    )
  })
}

export const isMissingProgram = (e: unknown): boolean =>
  typeof e === 'object' && e !== null && (e as { code?: string }).code === 'ENOENT'
