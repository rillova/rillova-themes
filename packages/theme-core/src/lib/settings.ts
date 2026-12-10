import { readFileSync } from 'node:fs'
import { z } from 'zod'
import type { SiteConfig } from '../schemas'
import { contrastRatio, readableOn } from './contrast'

/**
 * Réglages d'un thème (contrat §7) : `theme.settings.json` décrit chaque réglage et le jeton CSS
 * qu'il pilote ; le manifeste déclare les palettes. Les valeurs finales (défaut → palette → réglage
 * de l'utilisateur) deviennent un fichier CSS généré au build : aucun style en ligne (CSP).
 */
const token = z.string().regex(/^--[a-z0-9-]+$/)

const setting = z.discriminatedUnion('type', [
  z.object({
    id: z.string(),
    type: z.literal('color'),
    token,
    default: z.string().regex(/^#[0-9a-f]{6}$/i),
    contrastWith: token.optional(),
    minContrast: z.number().min(1).max(21).optional(),
  }),
  z.object({
    id: z.string(),
    type: z.literal('range'),
    token,
    default: z.number(),
    min: z.number(),
    max: z.number(),
    unit: z.string().max(5),
  }),
  z.object({
    id: z.string(),
    type: z.literal('select'),
    token,
    default: z.string(),
    options: z.array(z.object({ value: z.string(), css: z.string().max(200) })).min(1),
  }),
])

export const settingsSchema = z.object({
  groups: z.array(
    z.object({
      id: z.string(),
      label: z.record(z.string(), z.string()),
      settings: z.array(setting),
    }),
  ),
})

export const manifestSchema = z.object({
  id: z.string(),
  name: z.string(),
  contractVersion: z.literal(1),
  /**
   * Réglages retirés dans une version du thème (ex. couleur désormais calculée) : une valeur encore
   * enregistrée pour un site est ignorée au lieu de bloquer son build.
   */
  retiredSettings: z.array(z.string()).default([]),
  /** Paires propres au thème (ses jetons --<thème>-…), vérifiées comme les paires communes. */
  contrastPairs: z.array(z.tuple([token, token, z.number().min(1).max(21)])).default([]),
  presets: z.array(
    z.object({
      id: z.string(),
      label: z.record(z.string(), z.string()),
      tokens: z.record(token, z.string().max(200)),
    }),
  ),
})

export type ThemeSettings = z.infer<typeof settingsSchema>
export type ThemeManifest = z.infer<typeof manifestSchema>

/** Paires de jetons toujours contrôlées, quel que soit le thème (texte ≥ 4,5:1). */
const CORE_PAIRS: [string, string, number][] = [
  ['--rl-text', '--rl-bg', 4.5],
  ['--rl-text-muted', '--rl-bg', 4.5],
  ['--rl-text', '--rl-surface', 4.5],
  ['--rl-cta-text', '--rl-cta-bg', 4.5],
  ['--rl-on-primary', '--rl-primary', 4.5],
  ['--rl-on-accent', '--rl-accent', 4.5],
  ['--rl-primary', '--rl-bg', 4.5],
]

export type ResolvedTokens = { tokens: Record<string, string>; problems: string[] }

export function readThemeFiles(settingsPath: string, manifestPath: string) {
  return {
    settings: settingsSchema.parse(JSON.parse(readFileSync(settingsPath, 'utf8'))),
    manifest: manifestSchema.parse(JSON.parse(readFileSync(manifestPath, 'utf8'))),
  }
}

/** Valeurs finales des jetons et problèmes de contraste ou de saisie. */
export function resolveTokens(
  settings: ThemeSettings,
  manifest: ThemeManifest,
  theme: SiteConfig['theme'],
): ResolvedTokens {
  const problems: string[] = []
  const tokens: Record<string, string> = {}
  const all = settings.groups.flatMap((group) =>
    group.settings.map((s) => ({ ...s, key: `${group.id}.${s.id}` })),
  )
  for (const s of all) tokens[s.token] = cssValue(s, s.default)

  if (theme.preset) {
    const preset = manifest.presets.find((p) => p.id === theme.preset)
    if (preset) Object.assign(tokens, preset.tokens)
    else problems.push(`palette inconnue « ${theme.preset} »`)
  }

  for (const [key, value] of Object.entries(theme.settings)) {
    const s = all.find((candidate) => candidate.key === key)
    if (!s) {
      if (!manifest.retiredSettings.includes(key)) problems.push(`réglage inconnu « ${key} »`)
      continue
    }
    const css = checkedValue(s, value)
    if (css === null) problems.push(`valeur refusée pour « ${key} » : ${String(value)}`)
    else tokens[s.token] = css
  }

  // Textes posés sur la couleur principale et sur l'accent (badges) : calculés, jamais saisis.
  if (tokens['--rl-primary']) tokens['--rl-on-primary'] = readableOn(tokens['--rl-primary'])
  if (tokens['--rl-accent']) tokens['--rl-on-accent'] = readableOn(tokens['--rl-accent'])

  const pairs: [string, string, number][] = [
    ...CORE_PAIRS,
    ...manifest.contrastPairs,
    ...all.flatMap((s) =>
      s.type === 'color' && s.contrastWith
        ? [[s.token, s.contrastWith, s.minContrast ?? 4.5] as [string, string, number]]
        : [],
    ),
  ]
  for (const [foreground, background, min] of pairs) {
    const a = tokens[foreground]
    const b = tokens[background]
    if (!a || !b) continue
    const ratio = contrastRatio(a, b)
    if (ratio !== null && ratio < min) {
      problems.push(
        `contraste insuffisant entre ${foreground} (${a}) et ${background} (${b}) : ${ratio.toFixed(2)}:1, minimum ${min}:1`,
      )
    }
  }
  return { tokens, problems }
}

type Setting = z.infer<typeof setting>

function cssValue(s: Setting, value: string | number): string {
  if (s.type === 'range') return `${value}${s.unit}`
  if (s.type === 'select') return s.options.find((o) => o.value === value)?.css ?? String(value)
  return String(value)
}

/** Valeur d'un réglage de l'utilisateur, ou null si elle sort de ce que le thème autorise. */
function checkedValue(s: Setting, value: string | number | boolean): string | null {
  if (s.type === 'color') {
    return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value : null
  }
  if (s.type === 'range') {
    return typeof value === 'number' && value >= s.min && value <= s.max
      ? `${value}${s.unit}`
      : null
  }
  const option = s.options.find((o) => o.value === value)
  return option ? option.css : null
}

export function tokensCss(tokens: Record<string, string>): string {
  const lines = Object.entries(tokens)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([name, value]) => `  ${name}: ${value};`)
  // Fond sombre (palette Nuit, Minuit, Veillée…) : contrôles natifs et barres de défilement sombres.
  const bg = tokens['--rl-bg']
  const dark = bg
    ? (contrastRatio(bg, '#000000') ?? 21) < (contrastRatio(bg, '#ffffff') ?? 21)
    : false
  lines.push(`  color-scheme: ${dark ? 'dark' : 'light'};`)
  return `/* Généré par @rillova/theme-core à partir des réglages du site. */\n:root {\n${lines.join('\n')}\n}\n`
}
