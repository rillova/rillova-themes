import { spawnSync } from 'node:child_process'
import {
  cpSync,
  createReadStream,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { createServer, type Server } from 'node:http'
import { createRequire } from 'node:module'
import type { AddressInfo } from 'node:net'
import { extname, join, normalize, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import AxeBuilder from '@axe-core/playwright'
import { chromium } from 'playwright'
import { assembleFixtures, MODELS } from '../../../scripts/fixtures.mjs'
import type { Issue } from './check'
import { rule, type RuleId } from './rules'

const ROOT = fileURLToPath(new URL('../../../', import.meta.url))
/** Pages minimales d'un modèle construit (accueil, catégories, fiches, pages légales…). */
const MIN_PAGES = 5
const MOBILE = { width: 390, height: 844 }
const DESKTOP = { width: 1280, height: 900 }
/** Capture d'un thème : format des thèmes officiels, 300 Ko au plus (gardée par Rillova). */
const DESKTOP_SHOT = { width: 1280, height: 800 }
const MAX_SCREENSHOT = 300 * 1024

/** {@code screenshot} : accueil du premier modèle construit, en JPEG (base64), pour la carte du thème. */
export type BuildResult = { issues: Issue[]; pages: number; screenshot?: string }

/**
 * Construit chaque modèle de site de démonstration avec le thème importé (fichiers du thème
 * uniquement, point d'entrée écrit ici), puis inspecte chaque page dans un navigateur avec la CSP du
 * site : rendu, accessibilité (axe), débordement sur mobile, ressources bloquées.
 */
export async function buildAndInspect(
  themeDir: string,
  options: { models?: string[]; workDir?: string } = {},
): Promise<BuildResult> {
  const issues: Issue[] = []
  const add = (id: RuleId, message: string, file?: string) =>
    issues.push({ rule: id, severity: rule(id).severity, message, file })

  // Sous node_modules du dépôt : theme-core et Astro s'y résolvent, comme dans le dépôt d'un site.
  const work = resolve(
    options.workDir ?? join(ROOT, 'node_modules', '.cache', 'theme-check', String(process.pid)),
  )
  const manifest = prepareWorkspace(themeDir, work, add)

  let pages = 0
  const models = options.models ?? MODELS
  const sites: { model: string; dist: string }[] = []
  for (const model of models) {
    const data = siteData(model, work, manifest)
    const run = spawnSync('npx', ['astro', 'build', '--root', work], {
      cwd: work,
      env: { ...process.env, THEME_CHECK_DATA: data, ASTRO_TELEMETRY_DISABLED: '1' },
      encoding: 'utf8',
      timeout: 180_000,
    })
    if (run.status !== 0) {
      const output = `${run.stderr ?? ''}\n${run.stdout ?? ''}`
      add('build', `Modèle ${model} : ${lastError(output)}`)
      continue
    }
    const dist = join(work, `dist-${model}`)
    rmSync(dist, { recursive: true, force: true })
    renameSync(join(work, 'dist'), dist)
    const built = htmlPages(dist)
    pages += built.length
    if (built.length < MIN_PAGES || !built.includes('/')) {
      add(
        'pages-rendered',
        `Modèle ${model} : ${built.length} page(s) produite(s), au moins ${MIN_PAGES} attendues.`,
      )
    }
    sites.push({ model, dist })
  }
  if (sites.length === 0) return { issues, pages }
  await inspect(sites, add)
  return { issues, pages, screenshot: await capture(sites[0]!.dist) }
}

/**
 * Capture de l'accueil d'un site construit, sur toute sa hauteur (1280 px de large, JPEG dont la
 * qualité baisse par paliers pour tenir dans la limite), images des produits de démonstration
 * comprises (copiées après l'inspection, qui reste inchangée) : Rillova l'affiche sur la carte du
 * thème. Absente si le navigateur échoue : la capture n'est jamais une condition de la vérification.
 */
async function capture(dist: string): Promise<string | undefined> {
  cpSync(join(ROOT, 'sites', 'demo', 'public', 'demo'), join(dist, 'demo'), { recursive: true })
  const server = await serve(dist)
  const browser = await chromium.launch(
    process.env.PLAYWRIGHT_CHROMIUM ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM } : {},
  )
  try {
    const page = await browser.newPage({ viewport: DESKTOP_SHOT })
    await page.goto(`http://127.0.0.1:${(server.address() as AddressInfo).port}/`, {
      waitUntil: 'networkidle',
    })
    for (const quality of [75, 60, 45, 30]) {
      const image = await page.screenshot({ type: 'jpeg', quality, fullPage: true })
      if (image.length <= MAX_SCREENSHOT) return image.toString('base64')
    }
    return undefined
  } catch {
    return undefined
  } finally {
    await browser.close()
    server.close()
  }
}

export type Manifest = {
  id: string
  presets: { id: string }[]
  layout?: { header?: string; card?: string }
}

/** Dépôt du site d'essai depuis la racine du dépôt des thèmes (vérification et aperçu local). */
export const REPO_ROOT = ROOT

/**
 * Site d'essai dans {@code work} : fichiers du thème, point d'entrée écrit ici (le thème ne fournit
 * aucun code), configuration Astro et polices Fontsource. {@code demoImages} : images des produits de
 * démonstration servies aussi (aperçu local, captures). Renvoie le manifeste du thème.
 */
export function prepareWorkspace(
  themeDir: string,
  work: string,
  add: (id: RuleId, message: string) => void,
  options: { demoImages?: boolean } = {},
): Manifest {
  const manifest = JSON.parse(
    readFileSync(join(themeDir, 'rillova.theme.json'), 'utf8'),
  ) as Manifest
  rmSync(work, { recursive: true, force: true })
  mkdirSync(join(work, 'theme'), { recursive: true })
  cpSync(themeDir, join(work, 'theme'), { recursive: true })
  writeFileSync(join(work, 'theme', 'index.mjs'), entry(manifest.layout))
  writeFileSync(join(work, 'package.json'), '{ "private": true, "type": "module" }\n')
  writeFileSync(
    join(work, 'astro.config.mjs'),
    [
      "import theme from './theme/index.mjs'",
      "import { defineConfig } from 'astro/config'",
      '',
      'export default defineConfig({ integrations: [theme({ dataDir: process.env.THEME_CHECK_DATA })] })',
      '',
    ].join('\n'),
  )
  installFonts(themeDir, work, add)
  if (options.demoImages) {
    cpSync(join(ROOT, 'sites', 'demo', 'public', 'demo'), join(work, 'public', 'demo'), {
      recursive: true,
    })
  }
  return manifest
}

/**
 * Données de démonstration d'un modèle de site (tous les types de pages, catalogue, deux langues),
 * avec le thème et l'une de ses palettes (la première par défaut). Renvoie le dossier des données.
 */
export function siteData(model: string, work: string, manifest: Manifest, preset?: string): string {
  const data = assembleFixtures(model, join(work, 'data', model))
  const configFile = join(data, 'site.config.json')
  const config = JSON.parse(readFileSync(configFile, 'utf8'))
  const chosen = preset ?? manifest.presets[0]?.id
  config.theme = { id: manifest.id, ...(chosen ? { preset: chosen } : {}), settings: {} }
  writeFileSync(configFile, JSON.stringify(config, null, 2))
  return data
}

/** Point d'entrée du thème, écrit par Rillova : le thème importé ne fournit aucun code. */
export function entry(layout: { header?: string; card?: string } | undefined): string {
  const variants: Record<string, string> = {}
  if (layout?.header) variants.header = layout.header
  if (layout?.card) variants.card = layout.card
  return [
    "import { fileURLToPath } from 'node:url'",
    "import rillovaTheme from '@rillova/theme-core'",
    '',
    'const here = (path) => fileURLToPath(new URL(path, import.meta.url))',
    '',
    'export default function theme(options = {}) {',
    '  return rillovaTheme({',
    '    ...options,',
    `    variants: ${JSON.stringify(variants)},`,
    "    styles: [here('./theme.css')],",
    "    settings: here('./theme.settings.json'),",
    "    manifest: here('./rillova.theme.json'),",
    '  })',
    '}',
    '',
  ].join('\n')
}

/** Polices Fontsource absentes du dépôt : installées dans le dossier de travail, sans scripts. */
export function installFonts(
  themeDir: string,
  work: string,
  add: (id: RuleId, message: string) => void,
) {
  const css = readdirSync(themeDir)
    .filter((name) => name.endsWith('.css'))
    .map((name) => readFileSync(join(themeDir, name), 'utf8'))
    .join('\n')
  const wanted = new Set(
    [...css.matchAll(/@import\s+(?:url\()?['"]?(@fontsource(?:-variable)?\/[a-z0-9-]+)/gi)].map(
      (m) => m[1]!,
    ),
  )
  const require = createRequire(join(work, 'index.js'))
  const missing = [...wanted].filter((pkg) => {
    try {
      require.resolve(`${pkg}/package.json`)
      return false
    } catch {
      return true
    }
  })
  if (missing.length === 0) return
  const run = spawnSync(
    'npm',
    [
      'install',
      '--no-save',
      '--no-package-lock',
      '--ignore-scripts',
      '--no-audit',
      '--no-fund',
      '--prefix',
      work,
      ...missing,
    ],
    { encoding: 'utf8', timeout: 120_000 },
  )
  if (run.status !== 0) add('build', `Police introuvable sur npm : ${missing.join(', ')}.`)
}

/** Dernière ligne d'erreur utile d'une construction Astro (sans les couleurs du terminal). */
function lastError(output: string): string {
  const lines = output
    .replace(/\u001b\[[0-9;]*m/g, '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
  const error = lines.find((line) => /error|erreur|cannot|could not|failed/i.test(line))
  return (error ?? lines.at(-1) ?? 'échec de la construction').slice(0, 300)
}

/** Adresses des pages HTML construites (« / », « /categorie-exemple/ », « /404.html »…). */
function htmlPages(dist: string): string[] {
  const pages: string[] = []
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir)) {
      const path = join(dir, entry)
      if (statSync(path).isDirectory()) walk(path)
      else if (entry.endsWith('.html')) {
        const route = `/${relative(dist, path).split(sep).join('/')}`
        pages.push(route.endsWith('/index.html') ? route.slice(0, -'index.html'.length) : route)
      }
    }
  }
  walk(dist)
  return pages.sort()
}

/** Sert un site construit comme Cloudflare Pages, avec sa CSP (lue dans _headers). */
function serve(dist: string): Promise<Server> {
  const headers = existsSync(join(dist, '_headers'))
    ? readFileSync(join(dist, '_headers'), 'utf8')
    : ''
  const csp = /Content-Security-Policy:\s*(.+)/.exec(headers)?.[1]?.trim()
  const types: Record<string, string> = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css',
    '.js': 'text/javascript',
    '.svg': 'image/svg+xml',
    '.webp': 'image/webp',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.woff2': 'font/woff2',
    '.woff': 'font/woff',
    '.xml': 'application/xml',
    '.txt': 'text/plain; charset=utf-8',
  }
  const server = createServer((request, response) => {
    const path = normalize(decodeURIComponent(new URL(request.url ?? '/', 'http://x').pathname))
    let file = join(dist, path)
    if (!file.startsWith(dist)) {
      response.writeHead(403).end()
      return
    }
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html')
    const found = existsSync(file)
    const served = found ? file : join(dist, '404.html')
    response.writeHead(found ? 200 : 404, {
      'Content-Type': types[extname(served)] ?? 'application/octet-stream',
      ...(csp ? { 'Content-Security-Policy': csp } : {}),
    })
    createReadStream(served).pipe(response)
  })
  return new Promise((done) => server.listen(0, '127.0.0.1', () => done(server)))
}

async function inspect(
  sites: { model: string; dist: string }[],
  add: (id: RuleId, message: string) => void,
) {
  const browser = await chromium.launch(
    process.env.PLAYWRIGHT_CHROMIUM ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM } : {},
  )
  // Un même défaut se répète sur toutes les pages : regroupé par règle, avec un exemple.
  const axe = new Map<string, { help: string; pages: string[] }>()
  const overflow: string[] = []
  const csp = new Map<string, string[]>()
  try {
    for (const { model, dist } of sites) {
      const server = await serve(dist)
      const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
      try {
        for (const route of htmlPages(dist)) {
          const where = `${model} ${route}`
          const context = await browser.newContext({ viewport: DESKTOP })
          const page = await context.newPage()
          page.on('console', (message) => {
            const text = message.text()
            if (/Content Security Policy/i.test(text)) {
              const key = text.replace(/\s+/g, ' ').slice(0, 160)
              csp.set(key, [...(csp.get(key) ?? []), where])
            }
          })
          await page.goto(base + route, { waitUntil: 'networkidle' })
          const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()
          for (const violation of result.violations) {
            const entry = axe.get(violation.id) ?? { help: violation.help, pages: [] }
            entry.pages.push(where)
            axe.set(violation.id, entry)
          }
          await page.setViewportSize(MOBILE)
          const wide = await page.evaluate(
            () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
          )
          if (wide) overflow.push(where)
          await context.close()
        }
      } finally {
        server.close()
      }
    }
  } finally {
    await browser.close()
  }
  const example = (pages: string[]) => `${pages.length} page(s), ex. ${pages[0]}`
  for (const [id, { help, pages }] of axe) add('a11y-axe', `${id} — ${help} (${example(pages)}).`)
  if (overflow.length > 0)
    add('mobile-overflow', `Page plus large que l’écran à 390 px (${example(overflow)}).`)
  for (const [text, pages] of csp) add('csp-violation', `${text} (${example(pages)}).`)
}
