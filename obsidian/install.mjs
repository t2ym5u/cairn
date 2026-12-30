/**
 * Installs Cairn into a vault: `node install.mjs [vault]`.
 * Without an argument, into the starter vault next to this file.
 *
 * TaskNotes, the one third-party plugin Cairn relies on (ADR-0018), is
 * fetched at a pinned version — a vault that works today must still work
 * tomorrow, whatever TaskNotes publishes in between. Its settings
 * (`data.json`) are only written when the vault has none: an existing
 * TaskNotes configuration is the user's, not ours to overwrite.
 */
import { copyFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const TASKNOTES = '4.15.0'
const STARTER = path.resolve('coffre-demarrage')

const vault = path.resolve(process.argv[2] ?? STARTER)
if (!existsSync(path.join(vault, '.obsidian'))) {
  console.error(`${vault} n'est pas un coffre Obsidian (pas de dossier .obsidian).`)
  process.exit(1)
}
const plugins = path.join(vault, '.obsidian', 'plugins')

const cairn = path.join(plugins, 'cairn')
mkdirSync(cairn, { recursive: true })
for (const f of ['main.js', 'manifest.json', 'styles.css']) {
  copyFileSync(f, path.join(cairn, f))
}
console.log(`Cairn installé dans ${cairn}`)

const tasknotes = path.join(plugins, 'tasknotes')
mkdirSync(tasknotes, { recursive: true })
for (const f of ['main.js', 'manifest.json', 'styles.css']) {
  const url = `https://github.com/callumalpass/tasknotes/releases/download/${TASKNOTES}/${f}`
  const r = await fetch(url)
  if (!r.ok) {
    console.error(`TaskNotes ${TASKNOTES} : ${f} introuvable (${r.status}).`)
    process.exit(1)
  }
  writeFileSync(path.join(tasknotes, f), Buffer.from(await r.arrayBuffer()))
}
const settings = path.join(tasknotes, 'data.json')
if (vault !== STARTER && !existsSync(settings)) {
  copyFileSync(
    path.join(STARTER, '.obsidian', 'plugins', 'tasknotes', 'data.json'),
    settings,
  )
}
console.log(`TaskNotes ${TASKNOTES} installé dans ${tasknotes}`)
console.log(
  'À la première ouverture : Réglages → Plugins communautaires → désactiver le mode restreint.',
)
