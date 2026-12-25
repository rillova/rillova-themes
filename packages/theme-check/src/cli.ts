#!/usr/bin/env -S npx tsx
/**
 * Vérification d'un thème importé, en local ou par le vérificateur de Rillova :
 *   rillova-theme-check <dossier du thème> [--static] [--json]
 * Par défaut : contrôles sans exécution, puis construction de chaque modèle de site et inspection des
 * pages (--static : seulement les premiers). Code de sortie 0 si le thème passe toutes les règles
 * bloquantes, 1 sinon.
 */
import { resolve } from 'node:path'
import { rule } from './rules'
import { verifyTheme } from './verify'

const args = process.argv.slice(2)
const dir = args.find((arg) => !arg.startsWith('--'))
if (!dir) {
  console.error('Usage : rillova-theme-check <dossier du thème> [--static] [--json]')
  process.exit(2)
}
const report = await verifyTheme(resolve(dir), { build: !args.includes('--static') })
if (args.includes('--json')) {
  // Chaque problème porte la correction de sa règle (affichée telle quelle par Rillova).
  const withFix = (issues: typeof report.errors) =>
    issues.map((issue) => ({ ...issue, fix: rule(issue.rule).fix }))
  console.log(
    JSON.stringify(
      { ...report, errors: withFix(report.errors), warnings: withFix(report.warnings) },
      null,
      2,
    ),
  )
} else {
  const where = (file?: string, line?: number) =>
    file ? ` (${file}${line ? `:${line}` : ''})` : ''
  for (const issue of [...report.errors, ...report.warnings]) {
    const mark = issue.severity === 'error' ? '✗' : '!'
    console.log(`${mark} [${issue.rule}] ${issue.message}${where(issue.file, issue.line)}`)
    console.log(`    → ${rule(issue.rule).fix}`)
  }
  console.log(
    report.ok
      ? `✓ Thème ${report.theme?.name ?? ''} conforme (${report.pages > 0 ? `${report.pages} page(s) construites et inspectées` : 'contrôles sans construction'}), ${report.warnings.length} avertissement(s).`
      : `✗ ${report.errors.length} erreur(s) bloquante(s), ${report.warnings.length} avertissement(s).`,
  )
}
process.exit(report.ok ? 0 : 1)
