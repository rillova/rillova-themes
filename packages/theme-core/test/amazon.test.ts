import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { loadSite } from '../src/lib/site'
import { readAmazonPrices } from '../src/lib/amazonPrices'
import { amazonOffers, mergePrices, parseItems, run } from '../scripts/amazon-prices.mjs'

import { assembleFixtures } from '../../../scripts/fixtures.mjs'

const ASIN = 'B0TEST0001'

function editJson(path: string, edit: (data: any) => void) {
  const data = JSON.parse(readFileSync(path, 'utf8'))
  edit(data)
  writeFileSync(path, JSON.stringify(data))
}

/** Démo budget dont le produit sous le plafond porte un ASIN. */
function fixturesWithAsin(): string {
  const dir = assembleFixtures('budget', mkdtempSync(join(tmpdir(), 'rillova-amazon-')))
  editJson(join(dir, 'products/produit-beta.json'), (p) => (p.offers.FR[0].asin = ASIN))
  return dir
}

function writePrices(dir: string, prices: object) {
  writeFileSync(join(dir, 'amazon-prices.json'), JSON.stringify({ version: 1, prices }))
}

describe('prix Amazon dans le thème', () => {
  it('garde le prix de la fiche sans fichier de prix', () => {
    const dir = fixturesWithAsin()
    const entered = JSON.parse(readFileSync(join(dir, 'products/produit-beta.json'), 'utf8')).offers
      .FR[0]
    const offer = loadSite(dir).products.get('produit-beta')!.offers.FR![0]!
    expect(offer.priceMinor).toBe(entered.priceMinor)
    expect(offer.priceCheckedAt).toBe(entered.priceCheckedAt)
  })
  it('affiche le dernier prix récupéré avec sa date, même au-dessus du plafond', () => {
    const dir = fixturesWithAsin()
    writePrices(dir, {
      [`FR:${ASIN}`]: {
        priceMinor: 99900,
        currency: 'EUR',
        availability: 'OUT_OF_STOCK',
        checkedAt: '2026-12-20',
      },
    })
    const offer = loadSite(dir).products.get('produit-beta')!.offers.FR![0]!
    expect(offer).toMatchObject({
      priceMinor: 99900,
      availability: 'OUT_OF_STOCK',
      priceCheckedAt: '2026-12-20',
    })
  })
  it('avance la date des prix du site seulement quand toutes les offres ont un prix du jour', () => {
    const dir = fixturesWithAsin()
    const catalogDate = loadSite(dir).config.pricesUpdatedAt
    const price = (checkedAt: string) => ({
      priceMinor: 1000,
      currency: 'EUR',
      availability: 'IN_STOCK',
      checkedAt,
    })
    // Une seule offre retrouvée : les autres prix gardent la date du catalogue.
    writePrices(dir, { [`FR:${ASIN}`]: price('2099-01-02') })
    expect(loadSite(dir).config.pricesUpdatedAt).toBe(catalogDate)

    // Toutes les offres retrouvées : la plus ancienne vérification.
    const prices: Record<string, object> = {}
    let n = 0
    for (const file of readdirSync(join(dir, 'products'))) {
      editJson(join(dir, 'products', file), (p) => {
        for (const [market, offers] of Object.entries<any[]>(p.offers)) {
          for (const offer of offers) {
            offer.asin = `B0TEST${String(++n).padStart(4, '0')}`
            prices[`${market}:${offer.asin}`] = price(n === 1 ? '2099-01-01' : '2099-01-03')
          }
        }
      })
    }
    writePrices(dir, prices)
    expect(loadSite(dir).config.pricesUpdatedAt).toBe('2099-01-01')
  })
  it('ignore un fichier de prix invalide', () => {
    const dir = fixturesWithAsin()
    writeFileSync(join(dir, 'amazon-prices.json'), '{"version":2}')
    expect(readAmazonPrices(dir)).toEqual({})
    expect(() => loadSite(dir)).not.toThrow()
  })
})

describe('script de récupération', () => {
  it('liste les ASIN par marché', () => {
    expect([...(amazonOffers(fixturesWithAsin()).get('FR') ?? [])]).toEqual([ASIN])
  })
  it('lit le prix de l’offre gagnante et sa disponibilité', () => {
    const response = {
      itemsResult: {
        items: [
          {
            asin: ASIN,
            offersV2: {
              listings: [
                { price: { money: { amount: 20, currency: 'EUR' } } },
                {
                  isBuyBoxWinner: true,
                  price: { money: { amount: 129.99, currency: 'EUR' } },
                  availability: { type: 'IN_STOCK_SCARCE' },
                },
              ],
            },
          },
          { asin: 'B0NOPRICE1', offersV2: { listings: [] } },
        ],
      },
    }
    expect(parseItems(response, 'FR', '2026-12-20')).toEqual({
      [`FR:${ASIN}`]: {
        priceMinor: 12999,
        currency: 'EUR',
        availability: 'IN_STOCK',
        checkedAt: '2026-12-20',
      },
    })
    expect(parseItems({ itemResults: response.itemsResult }, 'FR', 'x')).toHaveProperty(
      `FR:${ASIN}`,
    )
  })
  it('garde les anciens prix non retrouvés', () => {
    const old = {
      priceMinor: 1,
      currency: 'EUR',
      availability: 'UNKNOWN' as const,
      checkedAt: '2026-12-01',
    }
    const merged = mergePrices(
      { version: 1, prices: { 'FR:A': old, 'FR:B': old } },
      { 'FR:B': { ...old, priceMinor: 2 } },
    )
    expect(merged.prices['FR:A']).toBe(old)
    expect(merged.prices['FR:B']?.priceMinor).toBe(2)
  })
  it('sans identifiants, ne contacte pas Amazon et garde les prix connus', async () => {
    const dir = fixturesWithAsin()
    writePrices(dir, {})
    const summary = await run(dir, {}, '2026-12-20')
    expect(summary).toMatch(/pas d’identifiants/)
    expect(JSON.parse(readFileSync(join(dir, 'amazon-prices.json'), 'utf8'))).toEqual({
      version: 1,
      prices: {},
    })
  })
})
