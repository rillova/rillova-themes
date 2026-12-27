#!/usr/bin/env -S npx tsx
/**
 * Captures d'un thème importé : l'accueil du site de démonstration, dans chaque palette, sur toute
 * sa hauteur (1280 px de large), enregistré dans le dossier du thème (`screenshots/<palette>-accueil.jpg`, comme les
 * thèmes officiels). Rillova affiche celle de la première palette sur la carte du thème.
 *
 *   npm run theme:screenshots -- chemin/vers/mon-theme [--model budget]
 */
import { existsSync, mkdirSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { dev } from 'astro'
import { chromium } from 'playwright'
import { MODELS } from '../../../scripts/fixtures.mjs'
import { prepareWorkspace, REPO_ROOT, siteData } from './build'
import { rule } from './rules'

const args = process.argv.slice(2)
const modelIndex = args.indexOf('--model')
const model = modelIndex >= 0 ? (args[modelIndex + 1] ?? 'budget') : 'budget'
const themeArg = args.find((arg, i) => !arg.startsWith('--') && args[i - 1] !== '--model')

if (!themeArg || !existsSync(join(resolve(themeArg), 'rillova.theme.json'))) {
  console.error('Usage : npm run theme:screenshots -- chemin/vers/mon-theme [--model budget]')
  process.exit(1)
}
if (!MODELS.includes(model)) {
  console.error(`Modèle inconnu : ${model}. Modèles disponibles : ${MODELS.join(', ')}.`)
  process.exit(1)
}

const themeDir = resolve(themeArg)
const work = join(
  REPO_ROOT,
  '.theme-dev',
  `${basename(themeDir).replace(/[^a-zA-Z0-9-]/g, '-')}-captures`,
)
const manifest = prepareWorkspace(
  themeDir,
  work,
  (id, message) => console.warn(`⚠ ${rule(id).title} — ${message}`),
  { demoImages: true },
)
process.env.ASTRO_TELEMETRY_DISABLED = '1'
mkdirSync(join(themeDir, 'screenshots'), { recursive: true })

const browser = await chromium.launch(
  process.env.PLAYWRIGHT_CHROMIUM ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM } : {},
)
try {
  for (const { id: preset } of manifest.presets) {
    process.env.THEME_CHECK_DATA = siteData(model, work, manifest, preset)
    // Barre d'outils d'Astro désactivée : elle apparaîtrait sur la capture.
    const server = await dev({
      root: work,
      logLevel: 'error',
      devToolbar: { enabled: false },
      server: { host: '127.0.0.1', port: 4390 },
    })
    try {
      const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
      await page.goto(`http://127.0.0.1:${server.address.port}/`, { waitUntil: 'networkidle' })
      const file = join(themeDir, 'screenshots', `${preset}-accueil.jpg`)
      await page.screenshot({ path: file, type: 'jpeg', quality: 70, fullPage: true })
      await page.close()
      console.log(`✓ ${join('screenshots', `${preset}-accueil.jpg`)}`)
    } finally {
      await server.stop()
    }
  }
} finally {
  await browser.close()
}
console.log(
  'Captures enregistrées dans le dossier du thème : Rillova affiche celle de la première palette.',
)
