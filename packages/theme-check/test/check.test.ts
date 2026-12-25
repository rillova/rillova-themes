import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { checkTheme } from '../src/check'
import { RULES } from '../src/rules'

const OFFICIAL = new URL('../../../themes/', import.meta.url).pathname
const dirs: string[] = []
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true })
})

/** Thème importé valide, construit à partir d'un thème officiel (mêmes fichiers, autre identifiant). */
function theme(edit?: (dir: string) => void, from = 'labo'): string {
  const dir = mkdtempSync(join(tmpdir(), 'rl-theme-'))
  dirs.push(dir)
  const manifest = JSON.parse(readFileSync(join(OFFICIAL, from, 'rillova.theme.json'), 'utf8'))
  manifest.id = 'essai'
  manifest.name = 'Mon thème'
  // Jetons propres au thème officiel renommés vers l'espace du thème importé.
  const rename = (text: string) => text.replaceAll(`--${from}-`, '--essai-')
  writeFileSync(join(dir, 'rillova.theme.json'), rename(JSON.stringify(manifest)))
  cpSync(join(OFFICIAL, from, 'theme.settings.json'), join(dir, 'theme.settings.json'))
  writeFileSync(
    join(dir, 'theme.settings.json'),
    rename(readFileSync(join(dir, 'theme.settings.json'), 'utf8')),
  )
  writeFileSync(
    join(dir, 'theme.css'),
    rename(readFileSync(join(OFFICIAL, from, 'src/styles', `${from}.css`), 'utf8')),
  )
  edit?.(dir)
  return dir
}

const ids = (report: ReturnType<typeof checkTheme>) => report.errors.map((issue) => issue.rule)

describe('vérification d’un thème importé', () => {
  it('refuse le squelette tel quel, même renommé, et accepte un squelette transformé', () => {
    const starter = new URL('../../../starter/', import.meta.url).pathname
    const asIs = checkTheme(starter)
    expect(asIs.errors.map((issue) => issue.rule)).toEqual(['starter-unchanged'])
    expect(asIs.warnings).toEqual([])
    const renamed = (css: string) => {
      const dir = mkdtempSync(join(tmpdir(), 'rl-starter-'))
      dirs.push(dir)
      cpSync(starter, dir, { recursive: true })
      const path = join(dir, 'rillova.theme.json')
      writeFileSync(path, readFileSync(path, 'utf8').replace('"mon-theme"', '"atelier"'))
      writeFileSync(join(dir, 'theme.css'), css)
      return checkTheme(dir)
    }
    const original = readFileSync(join(starter, 'theme.css'), 'utf8')
    expect(
      renamed(original.replaceAll('--mon-theme-', '--atelier-')).errors.map((i) => i.rule),
    ).toEqual(['starter-unchanged'])
    expect(
      renamed(`${original.replaceAll('--mon-theme-', '--atelier-')}\nh1 { font-weight: 800; }\n`)
        .errors,
    ).toEqual([])
  })

  it('chaque règle a un identifiant unique, une explication et une correction', () => {
    expect(new Set(RULES.map((r) => r.id)).size).toBe(RULES.length)
    for (const r of RULES) expect(r.why.length > 10 && r.fix.length > 10).toBe(true)
  })

  it.each(['folio', 'labo', 'cocon', 'verdict', 'sceau'])(
    'accepte le format des thèmes officiels (%s)',
    (from) => {
      const report = checkTheme(theme(undefined, from))
      expect(report.errors).toEqual([])
      expect(report.ok).toBe(true)
      expect(report.theme).toEqual({ id: 'essai', name: 'Mon thème' })
    },
  )

  it('lit les polices Fontsource à installer', () => {
    expect(checkTheme(theme()).fonts).toEqual([
      '@fontsource-variable/geist',
      '@fontsource-variable/geist-mono',
    ])
  })

  it('refuse un fichier manquant et tout code exécutable', () => {
    const report = checkTheme(
      theme((dir) => {
        rmSync(join(dir, 'theme.css'))
        writeFileSync(join(dir, 'index.js'), 'alert(1)')
        writeFileSync(join(dir, 'Header.astro'), '<script>alert(1)</script>')
        symlinkSync('/etc/passwd', join(dir, 'lien.md'))
      }),
    )
    expect(ids(report)).toEqual(
      expect.arrayContaining(['structure-required', 'structure-allowed-files']),
    )
    expect(report.errors.filter((issue) => issue.rule === 'structure-allowed-files')).toHaveLength(
      3,
    )
  })

  it('refuse un identifiant réservé et un nom avec balise', () => {
    const report = checkTheme(
      theme((dir) => {
        const path = join(dir, 'rillova.theme.json')
        const manifest = JSON.parse(readFileSync(path, 'utf8'))
        manifest.id = 'labo'
        manifest.name = '<b>X</b>'
        manifest.layout = { header: 'flottant' }
        writeFileSync(path, JSON.stringify(manifest))
      }),
    )
    expect(ids(report)).toEqual(
      expect.arrayContaining(['manifest-id', 'manifest-name', 'manifest-layout']),
    )
  })

  it('refuse une palette peu contrastée et un jeton hors espace', () => {
    const report = checkTheme(
      theme((dir) => {
        const path = join(dir, 'rillova.theme.json')
        const manifest = JSON.parse(readFileSync(path, 'utf8'))
        manifest.presets[0].tokens['--rl-text'] = '#eeeeee'
        manifest.presets[0].tokens['--autre-couleur'] = '#000000'
        writeFileSync(path, JSON.stringify(manifest))
      }),
    )
    expect(ids(report)).toEqual(expect.arrayContaining(['contrast', 'tokens-namespace']))
  })

  it('refuse les imports, adresses et constructions dangereuses dans le CSS', () => {
    const report = checkTheme(
      theme((dir) => {
        writeFileSync(
          join(dir, 'theme.css'),
          [
            "@import url('https://fonts.googleapis.com/css2?family=Inter');",
            "@import '@fontsource/inter/400.css';",
            '.a { background: url(https://pistage.example/p.gif); }',
            '.b { background: url("data:image/png;base64,AAAA"); }',
            '.c { width: expression(alert(1)); }',
            "@font-face { font-family: X; src: url('./fonts/x.woff2') format('woff2'); }",
            '.d { margin-left: 1rem; text-align: right; }',
          ].join('\n'),
        )
      }),
    )
    expect(ids(report)).toEqual(expect.arrayContaining(['css-import', 'css-url', 'css-dangerous']))
    expect(report.errors.filter((issue) => issue.rule === 'css-url')).toHaveLength(2)
    expect(report.warnings.map((issue) => issue.rule)).toEqual(['css-logical', 'css-logical'])
    expect(report.fonts).toEqual(['@fontsource/inter'])
  })

  it('signale une erreur de syntaxe CSS avec sa ligne', () => {
    const report = checkTheme(
      theme((dir) => writeFileSync(join(dir, 'theme.css'), '.a {\n  color: red;\n')),
    )
    expect(report.errors[0]).toMatchObject({ rule: 'css-syntax', file: 'theme.css', line: 1 })
  })
})
