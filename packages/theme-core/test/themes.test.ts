import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const THEMES = join(import.meta.dirname, '../../../themes')

/**
 * Une couleur écrite en dur dans un thème échappe au contrôle de contraste des palettes (ex : un fond
 * mélangé à du blanc, illisible en mode sombre). Seuls les blocs :root déclarent des valeurs ; les
 * ombres (noir translucide) restent permises.
 */
describe('feuilles de style des thèmes', () => {
  const sheets = readdirSync(THEMES).flatMap((theme) =>
    readdirSync(join(THEMES, theme, 'src/styles'))
      .filter((file) => file.endsWith('.css'))
      .map((file) => join(theme, 'src/styles', file)),
  )

  it.each(sheets)('%s : aucune couleur en dur hors des jetons', (file) => {
    const css = readFileSync(join(THEMES, file), 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/:root\s*\{[^}]*\}/g, '')
      .replace(/@font-face\s*\{[^}]*\}/g, '')
    const offending = css
      .split('\n')
      .filter((line) => !/box-shadow/.test(line))
      .filter((line) =>
        /#[0-9a-f]{3,8}\b|(?<![-\w])(white|black)(?![-\w])|rgba?\(\s*\d/i.test(line),
      )
    expect(offending).toEqual([])
  })
})
