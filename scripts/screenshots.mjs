/**
 * Captures des thèmes, montrées dans le réglage du thème d'un projet sur Rillova : pour chaque thème
 * et chaque palette, la démo (modèle « budget ») est construite puis capturée (accueil sur ordinateur,
 * fiche produit, accueil sur mobile). Seule la dernière version est gardée : les images remplacent
 * les précédentes dans themes/<thème>/screenshots/, lues par Rillova sur la branche principale.
 *
 * Usage (après npm run build) : node scripts/screenshots.mjs [thème…]
 * Navigateur : celui de Playwright (npx playwright install chromium), ou PLAYWRIGHT_CHROMIUM.
 */
import { execFileSync, spawn } from 'node:child_process'
import { mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { assembleFixtures } from './fixtures.mjs'

const ROOT = join(import.meta.dirname, '..')
const DEMO = join(ROOT, 'sites', 'demo')
const PORT = 4611
const QUALITY = 72

const VIEWS = [
  // Accueil sur toute sa hauteur (vignette : le haut ; « Aperçu » : la page entière).
  { name: 'accueil', page: 'home', viewport: { width: 1280, height: 800 }, scale: 1, full: true },
  { name: 'fiche', page: 'product', viewport: { width: 1280, height: 800 }, scale: 1 },
  { name: 'mobile', page: 'home', viewport: { width: 390, height: 844 }, scale: 2 },
]

const themes = process.argv.slice(2).length
  ? process.argv.slice(2)
  : readdirSync(join(ROOT, 'themes')).filter((t) => statSync(join(ROOT, 'themes', t)).isDirectory())

/** Première fiche produit du site construit (section « alternatives », propre aux fiches). */
function productPath(dist) {
  const walk = (dir, prefix) => {
    for (const name of readdirSync(dir).sort()) {
      const path = join(dir, name)
      if (statSync(path).isDirectory()) {
        const found = walk(path, `${prefix}${name}/`)
        if (found) return found
      } else if (name === 'index.html' && readFileSync(path, 'utf8').includes('class="rl-alt')) {
        return prefix
      }
    }
    return null
  }
  return walk(dist, '/') ?? '/'
}

async function serve(dist) {
  const server = spawn('node', [join(ROOT, 'scripts', 'serve.mjs'), dist, String(PORT)], {
    stdio: 'ignore',
  })
  for (let i = 0; i < 50; i++) {
    try {
      await fetch(`http://localhost:${PORT}/`)
      return server
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 100))
    }
  }
  server.kill()
  throw new Error('Serveur de démo injoignable')
}

const browser = await chromium.launch(
  process.env.PLAYWRIGHT_CHROMIUM ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM } : {},
)
try {
  for (const theme of themes) {
    const manifest = JSON.parse(
      readFileSync(join(ROOT, 'themes', theme, 'rillova.theme.json'), 'utf8'),
    )
    const out = join(ROOT, 'themes', theme, 'screenshots')
    rmSync(out, { recursive: true, force: true })
    mkdirSync(out, { recursive: true })
    for (const preset of manifest.presets.map((p) => p.id)) {
      const data = assembleFixtures(
        'budget',
        join(tmpdir(), `rillova-shots-${theme}-${preset}`),
        theme,
      )
      const configPath = join(data, 'site.config.json')
      const config = JSON.parse(readFileSync(configPath, 'utf8'))
      config.theme = { ...config.theme, id: theme, preset, settings: {} }
      writeFileSync(configPath, JSON.stringify(config))
      const dist = join(tmpdir(), `rillova-shots-dist-${theme}-${preset}`)
      execFileSync('npx', ['astro', 'build', '--outDir', dist], {
        cwd: DEMO,
        env: { ...process.env, DEMO_THEME: theme, DEMO_DATA: data },
        stdio: 'ignore',
      })
      const paths = { home: '/', product: productPath(dist) }
      const server = await serve(dist)
      try {
        for (const view of VIEWS) {
          const page = await browser.newPage({
            viewport: view.viewport,
            deviceScaleFactor: view.scale,
          })
          await page.goto(`http://localhost:${PORT}${paths[view.page]}`, {
            waitUntil: 'networkidle',
          })
          await page.screenshot({
            path: join(out, `${preset}-${view.name}.jpg`),
            type: 'jpeg',
            quality: QUALITY,
            fullPage: view.full === true,
          })
          await page.close()
        }
      } finally {
        server.kill()
      }
      console.log(`${theme} / ${preset} : captures prêtes`)
    }
  }
} finally {
  await browser.close()
}
