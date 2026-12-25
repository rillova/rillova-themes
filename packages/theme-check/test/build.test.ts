import { appendFileSync, cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { verifyTheme } from '../src/verify'

/**
 * Construction réelle et inspection dans un navigateur : lente (une construction Astro par modèle),
 * lancée seulement avec THEME_CHECK_BUILD=1 (npm run test:build).
 */
const OFFICIAL = new URL('../../../themes/labo/', import.meta.url).pathname
const dir = mkdtempSync(join(tmpdir(), 'rl-theme-build-'))
afterAll(() => rmSync(dir, { recursive: true, force: true }))

function copy() {
  const rename = (text: string) => text.replaceAll('--labo-', '--essai-')
  const manifest = JSON.parse(rename(readFileSync(join(OFFICIAL, 'rillova.theme.json'), 'utf8')))
  manifest.id = 'essai'
  manifest.name = 'Mon thème'
  manifest.layout = { header: 'bar' }
  writeFileSync(join(dir, 'rillova.theme.json'), JSON.stringify(manifest))
  writeFileSync(
    join(dir, 'theme.settings.json'),
    rename(readFileSync(join(OFFICIAL, 'theme.settings.json'), 'utf8')),
  )
  writeFileSync(
    join(dir, 'theme.css'),
    rename(readFileSync(join(OFFICIAL, 'src/styles/labo.css'), 'utf8')),
  )
}

describe.runIf(process.env.THEME_CHECK_BUILD === '1')(
  'construction et rendu d’un thème importé',
  () => {
    it('construit et inspecte un thème conforme', { timeout: 300_000 }, async () => {
      copy()
      const report = await verifyTheme(dir, { models: ['budget'] })
      expect(report.errors).toEqual([])
      expect(report.pages).toBeGreaterThanOrEqual(5)
    })

    it(
      'construit et inspecte le squelette transformé sans défaut',
      { timeout: 300_000 },
      async () => {
        const starter = new URL('../../../starter/', import.meta.url).pathname
        const work = mkdtempSync(join(tmpdir(), 'rl-starter-build-'))
        cpSync(starter, work, { recursive: true })
        const manifest = join(work, 'rillova.theme.json')
        writeFileSync(manifest, readFileSync(manifest, 'utf8').replace('"mon-theme"', '"atelier"'))
        appendFileSync(join(work, 'theme.css'), '\nh1 { font-weight: 800; }\n')
        const report = await verifyTheme(work, { models: ['budget'] })
        rmSync(work, { recursive: true, force: true })
        expect(report.errors).toEqual([])
      },
    )

    it('refuse un thème illisible ou qui déborde sur mobile', { timeout: 300_000 }, async () => {
      copy()
      appendFileSync(
        join(dir, 'theme.css'),
        '\n.rl-container { min-inline-size: 900px; }\nbody { color: #c8c8c8; }\n',
      )
      const report = await verifyTheme(dir, { models: ['budget'] })
      expect(report.errors.map((issue) => issue.rule)).toEqual(
        expect.arrayContaining(['a11y-axe', 'mobile-overflow']),
      )
    })
  },
)
