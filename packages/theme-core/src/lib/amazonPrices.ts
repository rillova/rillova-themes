import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { z } from 'zod'
import type { Product } from '../schemas'

/**
 * Prix Amazon récupérés par la Creators API (fichier amazon-prices.json écrit par
 * scripts/amazon-prices.mjs lors de la construction quotidienne, jamais commité). Clé : « FR:ASIN ».
 * Sans fichier, ou pour un ASIN absent, le prix saisi dans la fiche produit reste affiché.
 */
export const AMAZON_PRICES_FILE = 'amazon-prices.json'

const entry = z.object({
  priceMinor: z.number().int().nonnegative(),
  currency: z.string().regex(/^[A-Z]{3}$/),
  availability: z.enum(['IN_STOCK', 'OUT_OF_STOCK', 'PREORDER', 'UNKNOWN']),
  checkedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
})
const file = z.object({ version: z.literal(1), prices: z.record(z.string(), entry) })
export type AmazonPrices = z.infer<typeof file>['prices']

/** Prix du fichier, ou rien s'il est absent ou illisible (jamais bloquant pour le build). */
export function readAmazonPrices(dataDir: string): AmazonPrices {
  const path = join(dataDir, AMAZON_PRICES_FILE)
  if (!existsSync(path)) return {}
  try {
    const parsed = file.safeParse(JSON.parse(readFileSync(path, 'utf8')))
    return parsed.success ? parsed.data.prices : {}
  } catch {
    return {}
  }
}

/**
 * Dernier prix trouvé par l'API pour chaque offre qui a un ASIN (même marché) : prix, devise,
 * disponibilité et date de vérification remplacent ceux de la fiche. Renvoie le nombre d'offres
 * mises à jour.
 */
export function applyAmazonPrices(products: Iterable<Product>, prices: AmazonPrices): number {
  let applied = 0
  for (const product of products) {
    for (const [market, offers] of Object.entries(product.offers)) {
      for (const offer of offers) {
        const found = offer.asin ? prices[`${market}:${offer.asin}`] : undefined
        if (!found) continue
        offer.priceMinor = found.priceMinor
        offer.currency = found.currency
        offer.availability = found.availability
        offer.priceCheckedAt = found.checkedAt
        applied++
      }
    }
  }
  return applied
}

/**
 * Date des prix du site (« Prix vérifiés le … ») : la plus ancienne vérification parmi tous les prix
 * affichés. Un prix retrouvé par l'API compte pour sa date ; un prix de fiche, pour la date du
 * catalogue ({@code catalogDate}). Les prix Amazon du jour font donc avancer la date seulement quand
 * ils couvrent toutes les offres : jamais une date plus récente que le plus vieux prix.
 */
export function pricesCheckedOn(
  products: Iterable<Product>,
  prices: AmazonPrices,
  catalogDate: string,
): string {
  let oldest: string | null = null
  for (const product of products) {
    for (const [market, offers] of Object.entries(product.offers)) {
      for (const offer of offers) {
        const found = offer.asin ? prices[`${market}:${offer.asin}`] : undefined
        const date = found ? found.checkedAt : catalogDate
        if (oldest === null || date < oldest) oldest = date
      }
    }
  }
  return oldest ?? catalogDate
}
