import type { Page, Product } from '../schemas'
import type { SiteData } from './site'

/**
 * Produit qui illustre une page (accueil, articles liés) : le produit testé, le premier d'une
 * sélection, le premier cité par un guide, le premier d'une catégorie ; seulement s'il a une offre sur le marché de la page.
 */
export function illustration(site: SiteData, page: Page, market: string): Product | undefined {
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
  for (const reference of candidates) {
    const product = site.products.get(reference)
    if (product && (product.offers[market]?.length ?? 0) > 0) return product
  }
  return undefined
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
