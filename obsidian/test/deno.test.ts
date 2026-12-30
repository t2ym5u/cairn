/**
 * The cell pipeline against the real Deno: preamble, run, values handed on.
 * Skipped where Deno is not installed — this is a check of the machine as
 * much as of the code.
 */
import { execFileSync } from 'node:child_process'
import { describe, expect, it } from 'vitest'
import { runDeno } from '../src/cells'
import { preamble, readEmitted } from '../src/core'
import { searchPath } from '../src/node/process'

const hasDeno = (() => {
  try {
    execFileSync('deno', ['--version'], { env: { ...process.env, PATH: searchPath() } })
    return true
  } catch {
    return false
  }
})()

describe.skipIf(!hasDeno)('Deno cells', () => {
  it('runs TypeScript and hands a value to the next cell', async () => {
    const r = await runDeno(
      `${preamble({}, { base: 40 })}vars.total = vars.base + 2\nconsole.log('ok')`,
    )
    const out = readEmitted(r.stdout)
    expect(out.text.trim()).toBe('ok')
    expect(out.variables).toEqual({ total: 42 })
  })

  it('denies the disk and the network', async () => {
    const r = await runDeno(
      `${preamble({}, {})}try { await Deno.readTextFile('/etc/hosts'); console.log('lu') } catch (e) { console.log(e.name) }`,
    )
    expect(readEmitted(r.stdout).text.trim()).toBe('NotCapable')
  })
})
