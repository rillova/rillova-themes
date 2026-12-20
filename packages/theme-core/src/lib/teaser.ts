import type { Page, Product } from '../schemas'
import type { SiteData } from './site'

/**
 * Produit qui illustre une page (accueil, articles liés) : le produit testé, le premier d'une
 * sélection, le premier cité par un guide, le premier d'une catégorie ; seulement s'il a une offre sur le marché de la page.
 */
export function illustration(site: SiteData, page: Page, market: string): Product | undefined {
  return illustrators(site, page, market)[0]
}

/**
 * Illustrations d'une liste de cartes : chaque page prend le premier de ses produits dont la photo
 * n'est pas déjà dans la liste (un même n° 1 sur plusieurs pages ne répète pas sa photo) ; à défaut,
 * son premier produit. Toujours un produit présenté par la page.
 */
export function illustrations(
  site: SiteData,
  pages: readonly Page[],
  market: string,
): (Product | undefined)[] {
  const used = new Set<string>()
  return pages.map((page) => {
    const candidates = illustrators(site, page, market)
    const chosen = candidates.find((product) => !used.has(product.reference)) ?? candidates[0]
    if (chosen) used.add(chosen.reference)
    return chosen
  })
}

/** Produits d'une page qui peuvent l'illustrer, dans l'ordre de préférence. */
function illustrators(site: SiteData, page: Page, market: string): Product[] {
  const candidates =
    page.type === 'product'
      ? [page.product]
      : 'items' in page
        ? [...page.items].sort((a, b) => a.rank - b.rank).map((item) => item.product)
        : page.type === 'guide'
          ? [...page.relatedProducts, ...citedProducts(page.content)]
          : page.type === 'category'
            ? (site.categories.get(page.category)?.products ?? [])
            : []
  const products: Product[] = []
  for (const reference of new Set(candidates)) {
    const product = site.products.get(reference)
    if (product && (product.offers[market]?.length ?? 0) > 0) products.push(product)
  }
  return products
}

/** Produits cités par les blocs d'un contenu (cartes, grilles, tableaux, boutons), dans l'ordre. */
function citedProducts(blocks: Extract<Page, { type: 'guide' }>['content']): string[] {
  return blocks.flatMap((block) => {
    switch (block.type) {
      case 'productCard':
      case 'ctaButton':
      case 'prosCons':
        return [block.product]
      case 'productGrid':
      case 'comparisonTable':
        return block.products
      default:
        return []
    }
  })
}
