import { lstatSync, readFileSync, readdirSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import {
  manifestSchema,
  resolveTokens,
  settingsSchema,
  type ThemeManifest,
  type ThemeSettings,
} from '@rillova/theme-core/lib/settings'
import { checkCss } from './css'
import { rule, type RuleId, type Severity } from './rules'

export type Issue = {
  rule: RuleId
  severity: Severity
  message: string
  file?: string
  line?: number
}

export type Report = {
  ok: boolean
  /** Identifiant et nom lus dans le manifeste, s'il est valide. */
  theme: { id: string; name: string } | null
  errors: Issue[]
  warnings: Issue[]
  /** Paquets de polices Fontsource à installer avec le thème (lus dans les @import). */
  fonts: string[]
}

const LIMITS = {
  files: 200,
  totalBytes: 5 * 1024 * 1024,
  cssBytes: 300 * 1024,
  fontBytes: 500 * 1024,
}

/** Identifiants réservés : thèmes officiels et socle. */
const RESERVED = new Set([
  'folio',
  'labo',
  'cocon',
  'verdict',
  'sceau',
  'core',
  'theme-core',
  'rillova',
])

const ALLOWED = [
  /^rillova\.theme\.json$/,
  /^theme\.settings\.json$/,
  /^theme\.css$/,
  /^fonts\/[a-z0-9._-]+\.(woff2|woff|css)$/i,
  /^screenshots\/[a-z0-9._-]+\.(png|jpe?g|webp)$/i,
  /^[a-z0-9._-]+\.(md|txt)$/i,
  /^LICENSE(\.[a-z]+)?$/,
]

const HEADERS = ['masthead', 'bar', 'classic'] as const
const CARDS = ['stacked', 'row', 'compact'] as const

/**
 * Vérifie le thème du dossier {@code dir} sans rien exécuter : structure, manifeste, réglages,
 * contrastes de chaque palette et feuilles de styles. Le rapport liste les erreurs (bloquantes) et
 * les avertissements.
 */
export function checkTheme(dir: string): Report {
  const issues: Issue[] = []
  const add = (id: RuleId, message: string, file?: string, line?: number) =>
    issues.push({ rule: id, severity: rule(id).severity, message, file, line })

  const files = listFiles(dir, add)
  for (const name of ['rillova.theme.json', 'theme.settings.json', 'theme.css']) {
    if (!files.has(name)) add('structure-required', `Fichier manquant : ${name}.`)
  }

  let total = 0
  for (const [name, size] of files) {
    total += size
    if (!ALLOWED.some((pattern) => pattern.test(name))) {
      add('structure-allowed-files', `Fichier non autorisé : ${name}.`, name)
    }
    if (name.endsWith('.css') && size > LIMITS.cssBytes) {
      add('structure-size', `${name} pèse ${kb(size)}, au plus ${kb(LIMITS.cssBytes)}.`, name)
    }
    if (/\.woff2?$/.test(name) && name.startsWith('fonts/') && size > LIMITS.fontBytes) {
      add('structure-size', `${name} pèse ${kb(size)}, au plus ${kb(LIMITS.fontBytes)}.`, name)
    }
  }
  if (files.size > LIMITS.files) {
    add('structure-size', `${files.size} fichiers, au plus ${LIMITS.files}.`)
  }
  if (total > LIMITS.totalBytes) {
    add('structure-size', `Le thème pèse ${kb(total)}, au plus ${kb(LIMITS.totalBytes)}.`)
  }

  const manifest = files.has('rillova.theme.json') ? readManifest(dir, add) : null
  const settings = files.has('theme.settings.json') ? readSettings(dir, add) : null
  if (manifest && settings) {
    checkTokens(manifest, settings, add)
    checkContrast(manifest, settings, add)
  }

  checkStarter(dir, files, manifest, add)

  const fonts = new Set<string>()
  for (const name of [...files.keys()].filter((f) => f.endsWith('.css'))) {
    const css = checkCss(readFileSync(join(dir, name), 'utf8'), name)
    for (const issue of css.issues) add(issue.rule, issue.message, name, issue.line)
    for (const font of css.fonts) fonts.add(font)
  }

  const errors = issues.filter((issue) => issue.severity === 'error')
  return {
    ok: errors.length === 0,
    theme: manifest ? { id: manifest.id, name: manifest.name } : null,
    errors,
    warnings: issues.filter((issue) => issue.severity === 'warning'),
    fonts: [...fonts].sort(),
  }
}

type Add = (id: RuleId, message: string, file?: string, line?: number) => void

/** Squelette de thème (dossier starter/ du dépôt) : point de départ, jamais importable tel quel. */
const STARTER = new URL('../../../starter/', import.meta.url).pathname

function checkStarter(
  dir: string,
  files: Map<string, number>,
  manifest: ThemeManifest | null,
  add: Add,
) {
  if (manifest?.id === 'mon-theme') {
    add(
      'starter-unchanged',
      'Identifiant « mon-theme » du squelette : donnez au thème le sien.',
      'rillova.theme.json',
    )
    return
  }
  if (!files.has('theme.css') || !manifest) return
  try {
    // Comparaison sans commentaires, espaces ni nom des jetons propres au thème (--<id>-…).
    const normalize = (css: string, id: string) =>
      css
        .replaceAll(/\/\*[\s\S]*?\*\//g, '')
        .replaceAll(`--${id}-`, '--theme-')
        .replaceAll(/\s+/g, '')
    const css = normalize(readFileSync(join(dir, 'theme.css'), 'utf8'), manifest.id)
    const starter = normalize(readFileSync(join(STARTER, 'theme.css'), 'utf8'), 'mon-theme')
    if (css === starter) {
      add(
        'starter-unchanged',
        'theme.css est celle du squelette : donnez au thème sa propre apparence.',
        'theme.css',
      )
    }
  } catch {
    // Squelette absent (vérificateur hors du dépôt des thèmes) : seul l'identifiant est contrôlé.
  }
}

/** Fichiers du thème (chemins relatifs, séparateur /) et leur taille ; liens symboliques refusés. */
function listFiles(dir: string, add: Add): Map<string, number> {
  const files = new Map<string, number>()
  const walk = (current: string) => {
    for (const entry of readdirSync(current)) {
      const path = join(current, entry)
      const name = relative(dir, path).split(sep).join('/')
      const stat = lstatSync(path)
      if (stat.isSymbolicLink()) {
        add('structure-allowed-files', `Lien symbolique non autorisé : ${name}.`, name)
      } else if (stat.isDirectory()) {
        if (files.size <= LIMITS.files) walk(path)
      } else {
        files.set(name, stat.size)
      }
    }
  }
  walk(dir)
  return files
}

function readJson(dir: string, name: string, id: RuleId, add: Add): unknown {
  try {
    return JSON.parse(readFileSync(join(dir, name), 'utf8'))
  } catch (e) {
    add(id, `${name} n'est pas un JSON valide : ${(e as Error).message}`, name)
    return undefined
  }
}

function readManifest(dir: string, add: Add): ThemeManifest | null {
  const raw = readJson(dir, 'rillova.theme.json', 'manifest-schema', add)
  if (raw === undefined) return null
  const parsed = manifestSchema.safeParse(raw)
  if (!parsed.success) {
    for (const problem of parsed.error.issues) {
      add(
        'manifest-schema',
        `${problem.path.join('.') || 'manifeste'} : ${problem.message}`,
        'rillova.theme.json',
      )
    }
    return null
  }
  const manifest = parsed.data
  if (
    !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(manifest.id) ||
    manifest.id.length < 2 ||
    manifest.id.length > 40
  ) {
    add(
      'manifest-id',
      `Identifiant « ${manifest.id} » : lettres minuscules, chiffres et tirets, 2 à 40 caractères.`,
      'rillova.theme.json',
    )
  } else if (RESERVED.has(manifest.id)) {
    add('manifest-id', `Identifiant « ${manifest.id} » réservé à Rillova.`, 'rillova.theme.json')
  }
  const name = manifest.name.trim()
  if (name.length < 2 || name.length > 40 || /[<>]/.test(name)) {
    add(
      'manifest-name',
      'Le nom doit compter 2 à 40 caractères, sans < ni >.',
      'rillova.theme.json',
    )
  }
  const layout = (raw as { layout?: { header?: unknown; card?: unknown } }).layout
  if (layout !== undefined) {
    if (layout.header !== undefined && !HEADERS.includes(layout.header as never)) {
      add(
        'manifest-layout',
        `layout.header « ${String(layout.header)} » : ${HEADERS.join(', ')}.`,
        'rillova.theme.json',
      )
    }
    if (layout.card !== undefined && !CARDS.includes(layout.card as never)) {
      add(
        'manifest-layout',
        `layout.card « ${String(layout.card)} » : ${CARDS.join(', ')}.`,
        'rillova.theme.json',
      )
    }
  }
  return manifest
}

function readSettings(dir: string, add: Add): ThemeSettings | null {
  const raw = readJson(dir, 'theme.settings.json', 'settings-schema', add)
  if (raw === undefined) return null
  const parsed = settingsSchema.safeParse(raw)
  if (!parsed.success) {
    for (const problem of parsed.error.issues) {
      add(
        'settings-schema',
        `${problem.path.join('.') || 'réglages'} : ${problem.message}`,
        'theme.settings.json',
      )
    }
    return null
  }
  const seen = new Set<string>()
  for (const group of parsed.data.groups) {
    for (const s of group.settings) {
      const key = `${group.id}.${s.id}`
      if (seen.has(key))
        add('settings-schema', `Réglage en double : ${key}.`, 'theme.settings.json')
      seen.add(key)
    }
  }
  return parsed.data
}

function checkTokens(manifest: ThemeManifest, settings: ThemeSettings, add: Add) {
  const allowed = (token: string) =>
    token.startsWith('--rl-') || token.startsWith(`--${manifest.id}-`)
  for (const group of settings.groups) {
    for (const s of group.settings) {
      if (!allowed(s.token)) {
        add(
          'tokens-namespace',
          `Réglage ${group.id}.${s.id} : jeton ${s.token} hors de --rl-* et --${manifest.id}-*.`,
          'theme.settings.json',
        )
      }
    }
  }
  for (const preset of manifest.presets) {
    for (const token of Object.keys(preset.tokens)) {
      if (!allowed(token)) {
        add(
          'tokens-namespace',
          `Palette ${preset.id} : jeton ${token} hors de --rl-* et --${manifest.id}-*.`,
          'rillova.theme.json',
        )
      }
    }
  }
}

/** Contrastes des valeurs par défaut, puis de chaque palette. */
function checkContrast(manifest: ThemeManifest, settings: ThemeSettings, add: Add) {
  const variants: (string | undefined)[] = [undefined, ...manifest.presets.map((p) => p.id)]
  for (const preset of variants) {
    const { problems } = resolveTokens(settings, manifest, {
      id: manifest.id,
      preset,
      settings: {},
    })
    for (const problem of problems) {
      add(
        'contrast',
        `${preset ? `Palette ${preset}` : 'Valeurs par défaut'} : ${problem}.`,
        'rillova.theme.json',
      )
    }
  }
}

function kb(bytes: number): string {
  return `${Math.round(bytes / 1024)} Ko`
}
