import type { Page } from '../schemas'
import { type SiteData, pagePath } from './site'

/**
 * Redirections 301 des anciennes adresses d'une page (previousSlugs), directement vers l'adresse
 * actuelle (jamais de chaîne). Une ancienne adresse reprise par une autre page n'est pas redirigée.
 */
export function redirectRules(site: SiteData): string[] {
  const current = new Set(site.pages.map((routed) => routed.path))
  const rules = new Map<string, string>()
  for (const { page, path } of site.pages) {
    for (const slug of page.previousSlugs ?? []) {
      const from = pagePath({ ...page, slug } as Page, site.config, site.categories, site.products)
      if (from !== path && !current.has(from) && !rules.has(from)) rules.set(from, path)
    }
  }
  return [...rules].map(([from, to]) => `${from} ${to} 301`)
}

/**
 * Fichier _redirects final : règles déjà présentes (pages retirées par Rillova, dans public/), puis
 * anciennes adresses ; une adresse déjà redirigée n'est pas reprise.
 */
export function mergeRedirects(existing: string, rules: string[]): string {
  const taken = new Set(
    existing
      .split('\n')
      .map((line) => line.trim().split(/\s+/)[0])
      .filter((from): from is string => !!from && !from.startsWith('#')),
  )
  const added = rules.filter((rule) => !taken.has(rule.split(' ')[0] ?? ''))
  if (added.length === 0) return existing
  const head = existing.trimEnd()
  return `${head ? `${head}\n\n` : ''}# Anciennes adresses des pages (previousSlugs)\n${added.join('\n')}\n`
}
