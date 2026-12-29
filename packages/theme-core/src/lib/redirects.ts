import type { Page } from '../schemas'
import { type SiteData, pagePath } from './site'

/**
 * Redirections 301 des anciennes adresses d'une page (previousSlugs), directement vers l'adresse
 * actuelle (jamais de chaîne), des dossiers parents des fiches produit vers la page de leur
 * catégorie, et des autres dossiers sans page vers l'accueil de la langue. Une adresse reprise par une autre page n'est pas redirigée.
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
  // Dossier parent d'une fiche produit (« /detecteur-de-metaux-adultes/ » pour
  // « /detecteur-de-metaux-adultes/xp-deus-ii-rc/ ») : sans page à cette adresse, il mène à la page
  // de la catégorie (sinon une adresse remontée à la main donne une erreur 404).
  for (const { page, path } of site.pages) {
    if (page.type !== 'product') continue
    const parent = path.replace(/[^/]+\/$/, '')
    const category = site.products.get(page.product)?.category
    const hub = site.pages.find(
      (p) =>
        p.page.type === 'category' && p.page.category === category && p.page.locale === page.locale,
    )
    if (!hub || parent === '/' || parent === hub.path) continue
    if (!current.has(parent) && !rules.has(parent)) rules.set(parent, hub.path)
  }
  // Dossier de rubrique sans page (« /guides/ », « /meilleur/ », « /comparatif/ ») : il mène à
  // l'accueil de la langue de la page, plutôt qu'à une erreur 404.
  const homes = new Map(
    site.pages.filter((p) => p.page.type === 'home').map((p) => [p.page.locale, p.path]),
  )
  for (const { page, path } of site.pages) {
    if (page.type === 'home') continue
    const homePath = homes.get(page.locale)
    if (!homePath) continue
    let parent = path.replace(/[^/]+\/$/, '')
    while (parent.length > homePath.length && parent.startsWith(homePath)) {
      if (!current.has(parent) && !rules.has(parent)) rules.set(parent, homePath)
      parent = parent.replace(/[^/]+\/$/, '')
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
  return `${head ? `${head}\n\n` : ''}# Anciennes adresses des pages et dossiers sans page\n${added.join('\n')}\n`
}
