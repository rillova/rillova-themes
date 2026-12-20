/** Types du script de récupération des prix Amazon (utilisés par les tests). */
export type PriceEntry = {
  priceMinor: number
  currency: string
  availability: 'IN_STOCK' | 'OUT_OF_STOCK' | 'PREORDER' | 'UNKNOWN'
  checkedAt: string
}
export type PricesFile = { version: 1; prices: Record<string, PriceEntry> }
export const PRICES_FILE: string
export const MARKETPLACES: Record<string, string>
export function amazonOffers(contentDir: string): Map<string, Set<string>>
export function parseItems(
  response: unknown,
  market: string,
  today: string,
): Record<string, PriceEntry>
export function mergePrices(
  previous: PricesFile | null,
  found: Record<string, PriceEntry>,
): PricesFile
export function run(
  contentDir: string,
  env?: Record<string, string | undefined>,
  today?: string,
): Promise<string>
