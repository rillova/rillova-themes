import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { applyAmazonPrices, pricesCheckedOn, readAmazonPrices } from './amazonPrices'
import { join } from 'node:path'
import type { z } from 'zod'
import { dictionary } from '../i18n'
import {
  type Author,
  type Category,
  type Page,
  type Product,
  type SiteConfig,
  author as authorSchema,
  category as categorySchema,
  pageSchema,
  product as productSchema,
  siteConfig as siteConfigSchema,
} from '../schemas'
import { pick, splitLocale } from './locale'
import { typeset } from './typography'

/** Données d'un site, validées et reliées : chargées une seule fois par build. */
export type SiteData = {
  config: SiteConfig
  products: Map<string, Product>
  categories: Map<string, Category>
  authors: Map<string, Author>
  pages: RoutedPage[]
  /** Pages par translationKey (hreflang, sélecteur de langue). */
  translations: Map<string, RoutedPage[]>
  defaultLanguage: string
}

export type RoutedPage = { page: Page; path: string; language: string; market: string }

export class SiteDataError extends Error {
  constructor(readonly problems: string[]) {
    super(`Données du site invalides :\n- ${problems.join('\n- ')}`)
  }
}

function readJson(file: string): unknown {
  return JSON.parse(readFileSync(file, 'utf8'))
}

function readDir<T>(dir: string, schema: z.ZodType<T>, problems: string[]): T[] {
  if (!existsSync(dir)) return []
  return readdirSync(dir, { recursive: true, encoding: 'utf8' })
    .filter((name) => name.endsWith('.json'))
    .sort()
    .flatMap((name) => {
      const result = schema.safeParse(readJson(join(dir, name)))
      if (result.success) return [result.data]
      problems.push(
        `${join(dir, name)} : ${result.error.issues.map((i) => `${i.path.join('.')} ${i.message}`).join(' ; ')}`,
      )
      return []
    })
}

/**
 * Lit le dossier de données d'un site (site.config.json, products/, categories/, authors/, pages/),
 * valide chaque fichier contre le contrat, puis vérifie ce que les schémas ne peuvent pas voir :
 * références vers des produits, catégories et auteurs existants, plafond des pages budget, adresses
 * uniques. Toute anomalie arrête le build avec la liste complète des problèmes.
 */
export function loadSite(dataDir: string): SiteData {
  const problems: string[] = []
  const configResult = siteConfigSchema.safeParse(readJson(join(dataDir, 'site.config.json')))
  if (!configResult.success) {
    throw new SiteDataError(
      configResult.error.issues.map((i) => `site.config.json : ${i.path.join('.')} ${i.message}`),
    )
  }
  const config = configResult.data
  // Aperçus et tests : l'adresse réelle du serveur remplace le domaine (canonical, sitemap…).
  const override = process.env.RILLOVA_SITE_URL
  if (override) config.domain = new URL(override).origin
  const products = new Map(
    readDir(join(dataDir, 'products'), productSchema, problems).map((p) => [p.reference, p]),
  )
  const categories = new Map(
    readDir(join(dataDir, 'categories'), categorySchema, problems).map((c) => [c.id, c]),
  )
  const authors = new Map(
    readDir(join(dataDir, 'authors'), authorSchema, problems).map((a) => [a.id, a]),
  )
  const rawPages = readDir(join(dataDir, 'pages'), pageSchema, problems).map((page) =>
    typeset(page, splitLocale(page.locale).language),
  )
  const defaultLanguage = splitLocale(config.locales.default).language
  const locales = new Set([config.locales.default, ...config.locales.others])
  const programs = new Set(config.programs.map((p) => p.id))

  const requireProduct = (where: string, reference: string) => {
    if (!products.has(reference)) problems.push(`${where} : produit inconnu « ${reference} »`)
  }
  for (const product of products.values()) {
    for (const offers of Object.values(product.offers)) {
      for (const offer of offers) {
        if (!programs.has(offer.program)) {
          problems.push(`products/${product.reference} : programme inconnu « ${offer.program} »`)
        }
      }
    }
  }

  const pages: RoutedPage[] = []
  const paths = new Map<string, string>()
  for (const page of rawPages) {
    const where = `pages/${page.locale}/${page.id}`
    if (!locales.has(page.locale)) problems.push(`${where} : locale absente de site.config.json`)
    if (page.author && !authors.has(page.author)) problems.push(`${where} : auteur inconnu`)
    for (const reference of referencedProducts(page)) requireProduct(where, reference)
    if ('category' in page && typeof page.category === 'string' && !categories.has(page.category)) {
      problems.push(`${where} : catégorie inconnue « ${page.category} »`)
    }
    const { language, market } = splitLocale(page.locale)
    if (page.type === 'budget') {
      for (const item of page.items) {
        const price = lowestPrice(products.get(item.product), market)
        if (price !== null && price > page.maxPrice) {
          problems.push(
            `${where} : « ${item.product} » dépasse le plafond de la page (${price} > ${page.maxPrice})`,
          )
        }
      }
    }
    const path = pagePath(page, config, categories, products)
    const existing = paths.get(path)
    if (existing) problems.push(`${where} : adresse ${path} déjà utilisée par ${existing}`)
    paths.set(path, where)
    pages.push({ page, path, language, market })
  }
  if (problems.length > 0) throw new SiteDataError(problems)

  const translations = new Map<string, RoutedPage[]>()
  for (const routed of pages) {
    const key = routed.page.translationKey
    translations.set(key, [...(translations.get(key) ?? []), routed])
  }
  // Prix Amazon de l'API, appliqués après les contrôles (une hausse ne bloque jamais le build d'une
  // page budget) et seulement pour l'affichage ; sinon le prix de la fiche reste.
  const amazonPrices = readAmazonPrices(dataDir)
  // Date du pied de page : avancée par les prix du jour seulement s'ils couvrent toutes les offres.
  config.pricesUpdatedAt = pricesCheckedOn(products.values(), amazonPrices, config.pricesUpdatedAt)
  applyAmazonPrices(products.values(), amazonPrices)
  return { config, products, categories, authors, pages, translations, defaultLanguage }
}

/** Produits cités par une page (sélections, blocs, alternatives) : tous doivent exister. */
export function referencedProducts(page: Page): string[] {
  const refs = new Set<string>()
  const add = (reference: string) => refs.add(reference)
  const scan = (value: unknown): void => {
    if (Array.isArray(value)) value.forEach(scan)
    else if (value && typeof value === 'object') {
      for (const [key, nested] of Object.entries(value)) {
        if (key === 'product' && typeof nested === 'string') add(nested)
        else if ((key === 'products' || key === 'relatedProducts') && Array.isArray(nested)) {
          nested.filter((n): n is string => typeof n === 'string').forEach(add)
        } else scan(nested)
      }
    }
  }
  scan(page)
  return [...refs]
}

/** Prix le plus bas d'un produit sur un marché (unités mineures), null sans prix. */
export function lowestPrice(product: Product | undefined, market: string): number | null {
  const prices = (product?.offers[market] ?? [])
    .map((o) => o.priceMinor)
    .filter((p): p is number => p !== undefined)
  return prices.length > 0 ? Math.min(...prices) : null
}

/**
 * Adresse d'une page : langue principale sans préfixe, autres locales préfixées (`/en-gb/`),
 * segments traduits (`/comparatif/`, `/compare/`), barre oblique finale.
 */
export function pagePath(
  page: Page,
  config: SiteConfig,
  categories: Map<string, Category>,
  products: Map<string, Product>,
): string {
  const { language } = splitLocale(page.locale)
  const defaultLanguage = splitLocale(config.locales.default).language
  const prefix = page.locale === config.locales.default ? '' : `/${page.locale.toLowerCase()}`
  const segments = dictionary(language).segments
  const categorySlug = (id: string | undefined) =>
    id
      ? (categories.get(id)?.localizations[language]?.slug ??
        categories.get(id)?.localizations[defaultLanguage]?.slug ??
        id)
      : undefined
  const parts = (() => {
    switch (page.type) {
      case 'home':
        return []
      case 'category':
        return [page.slug || categorySlug(page.category) || page.id]
      case 'product': {
        const category = categorySlug(products.get(page.product)?.category)
        return [category, page.slug].filter((p): p is string => !!p)
      }
      case 'comparison':
        return [segments.comparison, page.slug]
      case 'roundup':
      case 'budget':
        return [segments.best, page.slug]
      case 'guide':
        return [segments.guides, page.slug]
      default:
        return [page.slug]
    }
  })()
  const path = [prefix, ...parts.filter(Boolean)].join('/')
  return `${path}/`.replace(/^\/?/, '/').replace(/\/+/g, '/')
}

/** Nom affiché d'un produit dans une langue. */
export function productName(product: Product, language: string, fallback: string): string {
  const localized = product.localizations[language] ?? product.localizations[fallback]
  return localized?.name ?? `${product.brand} ${product.model}`
}

export { pick }
