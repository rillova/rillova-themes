#!/usr/bin/env -S npx tsx
/**
 * Vérification d'un thème importé, en local ou par le vérificateur de Rillova :
 *   rillova-theme-check <dossier du thème> [--json]
 * Code de sortie 0 si le thème passe toutes les règles bloquantes, 1 sinon.
 */
import { resolve } from 'node:path'
import { checkTheme } from './check'
import { rule } from './rules'

const args = process.argv.slice(2)
const dir = args.find((arg) => !arg.startsWith('--'))
if (!dir) {
  console.error('Usage : rillova-theme-check <dossier du thème> [--json]')
  process.exit(2)
}
const report = checkTheme(resolve(dir))
if (args.includes('--json')) {
  console.log(JSON.stringify(report, null, 2))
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
      ? `✓ Thème ${report.theme?.name ?? ''} conforme (${report.warnings.length} avertissement(s)).`
      : `✗ ${report.errors.length} erreur(s) bloquante(s), ${report.warnings.length} avertissement(s).`,
  )
}
process.exit(report.ok ? 0 : 1)
