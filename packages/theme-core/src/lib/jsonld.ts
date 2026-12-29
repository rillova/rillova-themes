import type { Product } from '../schemas'
import { plainText } from './inline'
import { productName, type RoutedPage, type SiteData } from './site'
import { minorToAmount, splitLocale } from './locale'

/**
 * JSON-LD sérialisé sans risque d'injection : `<` échappé, donc impossible de fermer la balise
 * <script> depuis une donnée (contrat §6).
 */
export function serializeJsonLd(value: unknown): string {
  return JSON.stringify(value).replace(/</g, '\\u003c')
}

const AVAILABILITY: Record<string, string> = {
  IN_STOCK: 'https://schema.org/InStock',
  OUT_OF_STOCK: 'https://schema.org/OutOfStock',
  PREORDER: 'https://schema.org/PreOrder',
}

export function absolute(site: SiteData, path: string): string {
  return new URL(path, site.config.domain).href
}

function breadcrumb(site: SiteData, trail: { name: string; path: string }[]) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: trail.map((step, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: step.name,
      item: absolute(site, step.path),
    })),
  }
}

/** Produit avec ses offres du marché ; avis éditorial seulement s'il a été saisi (jamais inventé). */
function productLd(site: SiteData, product: Product, routed: RoutedPage, withReview: boolean) {
  const { language, market } = splitLocale(routed.page.locale)
  const localized = product.localizations[language] ?? product.localizations[site.defaultLanguage]
  const offers = (product.offers[market] ?? []).filter((o) => o.priceMinor !== undefined)
  const authorId = routed.page.author
  const author = authorId ? site.authors.get(authorId) : undefined
  return {
    '@type': 'Product',
    name: productName(product, language, site.defaultLanguage),
    ...(reviewUrl(site, product.reference, routed.page.locale)
      ? { url: reviewUrl(site, product.reference, routed.page.locale) }
      : {}),
    brand: { '@type': 'Brand', name: product.brand },
    ...(product.gtin ? { gtin: product.gtin } : {}),
    ...(product.mpn ? { mpn: product.mpn } : {}),
    ...(localized?.description ? { description: localized.description } : {}),
    image: product.images.map((image) => absolute(site, image.url)),
    ...(offers.length > 0
      ? {
          offers: offers.map((offer) => ({
            '@type': 'Offer',
            price: minorToAmount(offer.priceMinor ?? 0, offer.currency),
            priceCurrency: offer.currency,
            url: offer.url,
            seller: { '@type': 'Organization', name: offer.merchant },
            ...(AVAILABILITY[offer.availability]
              ? { availability: AVAILABILITY[offer.availability] }
              : {}),
          })),
        }
      : {}),
    ...(withReview && product.rating?.overall !== undefined && author
      ? {
          review: {
            '@type': 'Review',
            author: { '@type': 'Person', name: author.name },
            datePublished: routed.page.publishedAt,
            reviewRating: {
              '@type': 'Rating',
              ratingValue: product.rating.overall,
              bestRating: 10,
              worstRating: 0,
            },
            ...(localized && localized.pros.length > 0
              ? { positiveNotes: itemList(localized.pros) }
              : {}),
            ...(localized && localized.cons.length > 0
              ? { negativeNotes: itemList(localized.cons) }
              : {}),
          },
        }
      : {}),
  }
}

/** Adresse de la page de test d'un produit dans la langue de la page, si elle existe. */
function reviewUrl(site: SiteData, product: string, locale: string): string | undefined {
  const review = site.pages.find(
    (p) => p.page.type === 'product' && p.page.product === product && p.page.locale === locale,
  )
  return review ? absolute(site, review.path) : undefined
}

/** Questions-réponses de la page (texte brut), pour les moteurs génératifs. */
function faqLd(page: { faq?: { question: string; answer: string }[] }) {
  if (!page.faq || page.faq.length === 0) return undefined
  return {
    '@type': 'FAQPage',
    mainEntity: page.faq.map((entry) => ({
      '@type': 'Question',
      name: plainText(entry.question),
      acceptedAnswer: { '@type': 'Answer', text: plainText(entry.answer) },
    })),
  }
}

function itemList(texts: string[]) {
  return {
    '@type': 'ItemList',
    itemListElement: texts.map((name, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name,
    })),
  }
}

/** Article éditorial (guide, sélection) : titre, dates, auteur s'il est renseigné, éditeur, page. */
function articleLd(site: SiteData, routed: RoutedPage, url: string, image: string | undefined) {
  const { page } = routed
  const author = page.author ? site.authors.get(page.author) : undefined
  return {
    '@type': 'Article',
    headline: page.title,
    ...('publishedAt' in page && page.publishedAt ? { datePublished: page.publishedAt } : {}),
    dateModified: page.updatedAt,
    inLanguage: page.locale,
    mainEntityOfPage: url,
    ...(image ? { image } : {}),
    publisher: organization(site),
    ...(author ? { author: { '@type': 'Person', name: author.name } } : {}),
  }
}

/** Graphe JSON-LD d'une page (contrat §4 : un type schema.org par type de page). */
export function pageJsonLd(
  site: SiteData,
  routed: RoutedPage,
  trail: { name: string; path: string }[],
  /** Image de partage de la page, adresse absolue (celle d'og:image : produit, sinon logo PNG). */
  image?: string,
) {
  const { page } = routed
  const url = absolute(site, routed.path)
  const graph: Record<string, unknown>[] = []
  if (trail.length > 1) graph.push(breadcrumb(site, trail))

  switch (page.type) {
    case 'home':
      graph.push(
        { '@type': 'WebSite', name: site.config.name, url, inLanguage: page.locale },
        organization(site),
      )
      break
    case 'product': {
      const product = site.products.get(page.product)
      if (product) graph.push(productLd(site, product, routed, true))
      break
    }
    case 'roundup':
    case 'budget':
    case 'comparison':
    case 'category': {
      // Catégorie : ses produits dans l'ordre du catalogue ; sélections : par rang.
      const items =
        'items' in page
          ? [...page.items].sort((a, b) => a.rank - b.rank)
          : (site.categories.get(page.category)?.products ?? []).map((product, index) => ({
              product,
              rank: index + 1,
            }))
      graph.push({
        '@type': 'ItemList',
        name: page.title,
        itemListOrder: 'https://schema.org/ItemListOrderAscending',
        itemListElement: items
          // Un produit sans offre sur le marché de la page n'y est pas affiché (contrat §3.2).
          .filter(
            (item) => (site.products.get(item.product)?.offers[routed.market]?.length ?? 0) > 0,
          )
          .map((item, index) => {
            const product = site.products.get(item.product)
            const reviewed = reviewUrl(site, item.product, page.locale)
            return {
              '@type': 'ListItem',
              position: index + 1,
              name: product
                ? productName(product, routed.language, site.defaultLanguage)
                : item.product,
              ...(reviewed ? { url: reviewed } : {}),
            }
          }),
      })
      if (page.type !== 'category') graph.push(articleLd(site, routed, url, image))
      break
    }
    case 'guide':
      graph.push(articleLd(site, routed, url, image))
      break
    default:
      graph.push({ '@type': 'WebPage', name: page.title, url, inLanguage: page.locale })
  }
  const faq = faqLd(page as { faq?: { question: string; answer: string }[] })
  if (faq) graph.push(faq)
  return { '@context': 'https://schema.org', '@graph': graph.map((node) => ({ ...node })) }
}

export { plainText }

/** Éditeur du site, avec son logo quand il en a un (fichier fixé par Rillova dans /brand/). */
function organization(site: SiteData) {
  const logo = site.config.brand?.logo
  return {
    '@type': 'Organization',
    name: site.config.legal.publisher,
    url: site.config.domain,
    ...(logo ? { logo: absolute(site, logo.src) } : {}),
  }
}
