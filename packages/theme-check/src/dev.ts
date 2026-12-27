#!/usr/bin/env -S npx tsx
/**
 * Aperçu local d'un thème importé : le même site de démonstration que la vérification (tous les
 * types de pages, catalogue, deux langues), servi par Astro sur http://localhost:4321. Chaque
 * enregistrement dans le dossier du thème est recopié : la feuille de styles se met à jour dans le
 * navigateur, un changement de manifeste ou de réglages relance le serveur.
 *
 *   npm run theme:dev -- chemin/vers/mon-theme [--model budget] [--preset <palette>] [--port 4321]
 */
import { cpSync, existsSync, readFileSync, rmSync, watch, writeFileSync } from 'node:fs'
import { basename, join, resolve, sep } from 'node:path'
import { dev } from 'astro'
import { MODELS } from '../../../scripts/fixtures.mjs'
import { entry, installFonts, type Manifest, prepareWorkspace, REPO_ROOT, siteData } from './build'
import { rule } from './rules'

const args = process.argv.slice(2)
const option = (name: string) => {
  const index = args.indexOf(`--${name}`)
  return index >= 0 ? args[index + 1] : undefined
}
const positional = args.filter((arg, i) => !arg.startsWith('--') && !args[i - 1]?.startsWith('--'))
const themeArg = positional[0]
const model = option('model') ?? 'budget'
const port = Number(option('port') ?? 4321)

if (!themeArg || !existsSync(join(resolve(themeArg), 'rillova.theme.json'))) {
  console.error(
    [
      'Usage : npm run theme:dev -- chemin/vers/mon-theme [--model budget] [--preset <palette>] [--port 4321]',
      themeArg ? `Aucun fichier rillova.theme.json dans ${resolve(themeArg)}.` : '',
    ]
      .filter(Boolean)
      .join('\n'),
  )
  process.exit(1)
}
if (!MODELS.includes(model)) {
  console.error(`Modèle inconnu : ${model}. Modèles disponibles : ${MODELS.join(', ')}.`)
  process.exit(1)
}

const themeDir = resolve(themeArg)
// Hors de node_modules (sinon Vite ne suit pas les fichiers modifiés), sous le dépôt : theme-core et
// Astro s'y résolvent comme dans le dépôt d'un site.
const work = join(REPO_ROOT, '.theme-dev', basename(themeDir).replace(/[^a-zA-Z0-9-]/g, '-'))
const warn = (id: Parameters<typeof rule>[0], message: string) =>
  console.warn(`⚠ ${rule(id).title} — ${message}`)

let manifest: Manifest = prepareWorkspace(themeDir, work, warn, { demoImages: true })
const presets = () => manifest.presets.map((p) => p.id)
let preset = option('preset')
if (preset && !presets().includes(preset)) {
  console.error(`Palette inconnue : ${preset}. Palettes du thème : ${presets().join(', ')}.`)
  process.exit(1)
}
process.env.THEME_CHECK_DATA = siteData(model, work, manifest, preset)
process.env.ASTRO_TELEMETRY_DISABLED = '1'

let server: Awaited<ReturnType<typeof dev>> | null = null

async function start() {
  server = await dev({ root: work, logLevel: 'warn', server: { port, host: '127.0.0.1' } })
  console.log(
    [
      '',
      `Aperçu du thème « ${manifest.id} » : http://localhost:${server.address.port}/`,
      `Modèle de site : ${model} (autres : ${MODELS.filter((m) => m !== model).join(', ')}, avec --model).`,
      `Palette : ${preset ?? presets()[0] ?? 'aucune'} (palettes : ${presets().join(', ')}, avec --preset).`,
      'Enregistrez vos fichiers : la page se met à jour. Ctrl+C pour arrêter.',
      `Avant l’import : npm run theme:check -- ${themeArg}`,
      '',
    ].join('\n'),
  )
}

let restarting: Promise<void> | null = null
async function restart(reason: string) {
  if (restarting) return
  restarting = (async () => {
    console.log(`↻ ${reason} : relance de l’aperçu…`)
    await server?.stop()
    try {
      manifest = JSON.parse(readFileSync(join(themeDir, 'rillova.theme.json'), 'utf8')) as Manifest
      if (preset && !presets().includes(preset)) preset = undefined
      writeFileSync(join(work, 'theme', 'index.mjs'), entry(manifest.layout))
      process.env.THEME_CHECK_DATA = siteData(model, work, manifest, preset)
      await start()
    } catch (error) {
      console.error(
        `✖ Aperçu arrêté : ${(error as Error).message}. Corrigez puis enregistrez à nouveau.`,
      )
    }
  })()
  await restarting
  restarting = null
}

// Fichiers du thème recopiés à chaque enregistrement (regroupés : un éditeur écrit en plusieurs fois).
let pending = new Set<string>()
let timer: NodeJS.Timeout | undefined
watch(themeDir, { recursive: true }, (_event, name) => {
  if (!name || name.split(sep).some((part) => part.startsWith('.') || part === 'node_modules'))
    return
  pending.add(name.toString())
  clearTimeout(timer)
  timer = setTimeout(() => void sync(), 150)
})

async function sync() {
  const changed = [...pending]
  pending = new Set()
  for (const name of changed) {
    const from = join(themeDir, name)
    const to = join(work, 'theme', name)
    if (existsSync(from)) cpSync(from, to, { recursive: true })
    else rmSync(to, { recursive: true, force: true })
  }
  if (changed.some((name) => name.endsWith('.css'))) installFonts(themeDir, work, warn)
  const structural = changed.find((name) => name.endsWith('.json'))
  if (structural) await restart(`${structural} modifié`)
}

process.on('SIGINT', () => {
  void server?.stop().finally(() => process.exit(0))
})

await start()
