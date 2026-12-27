import { buildAndInspect } from './build'
import { checkTheme, type Report } from './check'

/**
 * Vérification complète : contrôles sans exécution, puis, s'ils passent, construction de chaque
 * modèle de site et inspection des pages dans un navigateur.
 */
export async function verifyTheme(
  dir: string,
  options: { build?: boolean; models?: string[] } = {},
): Promise<Report & { pages: number; screenshot?: string }> {
  const report = checkTheme(dir)
  if (!report.ok || options.build === false) return { ...report, pages: 0 }
  const built = await buildAndInspect(dir, { models: options.models })
  const errors = [...report.errors, ...built.issues.filter((issue) => issue.severity === 'error')]
  const warnings = [
    ...report.warnings,
    ...built.issues.filter((issue) => issue.severity === 'warning'),
  ]
  return {
    ...report,
    ok: errors.length === 0,
    errors,
    warnings,
    pages: built.pages,
    // Capture de l'accueil (JPEG en base64), affichée par Rillova sur la carte du thème.
    ...(built.screenshot ? { screenshot: built.screenshot } : {}),
  }
}
