import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { contrastRatio } from '../src/lib/contrast'
import { readThemeFiles, resolveTokens, tokensCss } from '../src/lib/settings'

const FOLIO = join(import.meta.dirname, '../../../themes/folio')
const theme = () =>
  readThemeFiles(join(FOLIO, 'theme.settings.json'), join(FOLIO, 'rillova.theme.json'))
const resolve = (preset: string | undefined, settings: Record<string, string | number>) => {
  const { settings: schema, manifest } = theme()
  return resolveTokens(schema, manifest, { id: 'folio', preset, settings })
}

describe('contraste', () => {
  it('calcule le ratio WCAG', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 0)
    expect(contrastRatio('#777777', '#ffffff')).toBeCloseTo(4.48, 1)
  })
})

/** Chaque palette de chaque thème du dépôt (et les valeurs par défaut) : une palette ajoutée est
 * vérifiée sans toucher aux tests. */
const THEMES = join(import.meta.dirname, '../../../themes')
const palettes = readdirSync(THEMES).flatMap((id) => {
  const dir = join(THEMES, id)
  const manifest = JSON.parse(readFileSync(join(dir, 'rillova.theme.json'), 'utf8')) as {
    presets?: { id: string }[]
  }
  return [...(manifest.presets ?? []).map((p) => p.id), undefined].map(
    (preset) => [id, preset ?? '(défaut)', dir, preset] as const,
  )
})

describe('palettes des thèmes', () => {
  it.each(palettes)(
    '%s, palette %s : tous les contrastes sont respectés',
    (id, _l, dir, preset) => {
      const files = readThemeFiles(
        join(dir, 'theme.settings.json'),
        join(dir, 'rillova.theme.json'),
      )
      expect(
        resolveTokens(files.settings, files.manifest, { id, preset, settings: {} }).problems,
      ).toEqual([])
    },
  )
})

describe('réglages de Folio', () => {
  it('applique la palette puis les réglages de l’utilisateur et calcule les textes posés dessus', () => {
    const { tokens } = resolve('nuit', { 'colors.primary': '#0e7490', 'shape.radius': 8 })
    expect(tokens['--rl-primary']).toBe('#0e7490')
    expect(tokens['--rl-radius']).toBe('8px')
    expect(tokens['--rl-on-primary']).toBe('#ffffff')
    expect(tokensCss(tokens)).toContain('--rl-primary: #0e7490;')
  })

  it('refuse une combinaison illisible, une valeur hors limites et un réglage inconnu', () => {
    const { problems } = resolve('encre', {
      'cta.text': '#f5f5f5',
      'cta.background': '#ffffff',
      'shape.radius': 99,
      'colors.inconnu': '#000000',
    })
    expect(problems.join('\n')).toMatch(/contraste insuffisant entre --rl-cta-text/)
    expect(problems.join('\n')).toMatch(/valeur refusée pour « shape.radius »/)
    expect(problems.join('\n')).toMatch(/réglage inconnu « colors.inconnu »/)
  })

  it('déduit le mode sombre du fond de la palette', () => {
    expect(tokensCss(resolve('nuit', {}).tokens)).toContain('color-scheme: dark;')
    expect(tokensCss(resolve('encre', {}).tokens)).toContain('color-scheme: light;')
  })

  it('ignore un réglage retiré du thème (valeur encore enregistrée par un site)', () => {
    const { problems } = resolve('encre', { 'colors.textMuted': '#5e574e' })
    expect(problems).toEqual([])
  })

  it('refuse une valeur qui n’est pas une couleur (pas d’injection de CSS)', () => {
    const { problems } = resolve('encre', { 'colors.primary': 'red; } body { display: none' })
    expect(problems.join('\n')).toMatch(/valeur refusée pour « colors.primary »/)
  })
})
