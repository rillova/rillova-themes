import postcss, { CssSyntaxError } from 'postcss'
import type { RuleId } from './rules'

export type CssIssue = { rule: RuleId; message: string; line?: number }

/** Import autorisé : une police Fontsource (paquet npm) ou une feuille de polices du thème. */
const FONTSOURCE = /^(@fontsource(?:-variable)?\/[a-z0-9-]+)(?:\/[a-z0-9.-]+\.css)?$/
const LOCAL_FONT_CSS = /^\.?\/?fonts\/[a-z0-9._-]+\.css$/i
/** url() autorisée : une police du thème, ou une petite image SVG en data:. */
const LOCAL_FONT = /^\.?\/?(?:\.\.\/)?fonts\/[a-z0-9._-]+\.(woff2|woff)(?:[?#][a-z0-9=&-]*)?$/i
const SVG_DATA_MAX = 4096
const DANGEROUS = /(expression\s*\(|behavior\s*:|-moz-binding|javascript\s*:)/i
const PHYSICAL = new Set([
  'margin-left',
  'margin-right',
  'padding-left',
  'padding-right',
  'left',
  'right',
  'border-left',
  'border-right',
  'border-left-width',
  'border-right-width',
  'border-left-color',
  'border-right-color',
])
/** Au-delà, les avertissements de propriétés physiques sont résumés en un seul. */
const LOGICAL_REPORTS = 10

/**
 * Contrôle d'une feuille de styles sans l'exécuter : syntaxe, imports, adresses, constructions
 * dangereuses et propriétés physiques (avertissement). Renvoie aussi les paquets de polices importés.
 */
export function checkCss(source: string, file: string): { issues: CssIssue[]; fonts: string[] } {
  const issues: CssIssue[] = []
  const fonts = new Set<string>()
  let root: postcss.Root
  try {
    root = postcss.parse(source, { from: file })
  } catch (e) {
    if (e instanceof CssSyntaxError) {
      issues.push({ rule: 'css-syntax', message: e.reason, line: e.line })
    } else {
      issues.push({ rule: 'css-syntax', message: (e as Error).message })
    }
    return { issues, fonts: [] }
  }

  root.walkComments((comment) => {
    comment.remove()
  })
  const clean = root.toString()
  const dangerous = DANGEROUS.exec(clean)
  if (dangerous) {
    issues.push({ rule: 'css-dangerous', message: `Construction interdite : « ${dangerous[0]} ».` })
  }

  root.walkAtRules('import', (atRule) => {
    const target = importTarget(atRule.params)
    const line = atRule.source?.start?.line
    if (target === null) {
      issues.push({ rule: 'css-import', message: `@import illisible : ${atRule.params}.`, line })
      return
    }
    const font = FONTSOURCE.exec(target)
    if (font?.[1]) fonts.add(font[1])
    else if (!LOCAL_FONT_CSS.test(target)) {
      issues.push({ rule: 'css-import', message: `@import non autorisé : ${target}.`, line })
    }
  })

  const checkUrls = (value: string, line: number | undefined) => {
    for (const match of value.matchAll(/url\(\s*(['"]?)([^'")]*)\1\s*\)/gi)) {
      const target = (match[2] ?? '').trim()
      if (target.startsWith('data:')) {
        if (!/^data:image\/svg\+xml[;,]/i.test(target)) {
          issues.push({
            rule: 'css-url',
            message: 'Seules les images SVG sont permises en data:.',
            line,
          })
        } else if (target.length > SVG_DATA_MAX) {
          issues.push({
            rule: 'css-url',
            message: `Image data: de ${target.length} caractères, au plus ${SVG_DATA_MAX}.`,
            line,
          })
        }
      } else if (!LOCAL_FONT.test(target)) {
        issues.push({ rule: 'css-url', message: `Ressource non autorisée : url(${target}).`, line })
      }
    }
  }
  root.walkDecls((decl) => {
    const line = decl.source?.start?.line
    checkUrls(decl.value, line)
    const prop = decl.prop.toLowerCase()
    const physical =
      PHYSICAL.has(prop) ||
      ((prop === 'text-align' || prop === 'float' || prop === 'clear') &&
        /^(left|right)$/i.test(decl.value.trim()))
    if (physical) issues.push({ rule: 'css-logical', message: `${decl.prop}: ${decl.value}`, line })
  })
  root.walkAtRules((atRule) => {
    if (atRule.name !== 'import') checkUrls(atRule.params, atRule.source?.start?.line)
  })

  const logical = issues.filter((issue) => issue.rule === 'css-logical')
  if (logical.length > LOGICAL_REPORTS) {
    const kept = issues.filter((issue) => issue.rule !== 'css-logical')
    kept.push(...logical.slice(0, LOGICAL_REPORTS), {
      rule: 'css-logical',
      message: `… et ${logical.length - LOGICAL_REPORTS} autres propriétés physiques.`,
    })
    return { issues: kept, fonts: [...fonts] }
  }
  return { issues, fonts: [...fonts] }
}

/** Cible d'un @import : « 'x' », « "x" » ou « url(x) », suivie éventuellement d'une media query. */
function importTarget(params: string): string | null {
  const quoted = /^\s*(['"])([^'"]+)\1/.exec(params)
  if (quoted?.[2]) return quoted[2].trim()
  const url = /^\s*url\(\s*(['"]?)([^'")]+)\1\s*\)/i.exec(params)
  return url?.[2] ? url[2].trim() : null
}
