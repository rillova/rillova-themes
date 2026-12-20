import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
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
  editJson(join(dir, 'products/velox-pace-3.json'), (p) => (p.offers.FR[0].asin = ASIN))
  return dir
}

function writePrices(dir: string, prices: object) {
  writeFileSync(join(dir, 'amazon-prices.json'), JSON.stringify({ version: 1, prices }))
}

describe('prix Amazon dans le thème', () => {
  it('garde le prix de la fiche sans fichier de prix', () => {
    const dir = fixturesWithAsin()
    const entered = JSON.parse(readFileSync(join(dir, 'products/velox-pace-3.json'), 'utf8')).offers
      .FR[0]
    const offer = loadSite(dir).products.get('velox-pace-3')!.offers.FR![0]!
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
    const offer = loadSite(dir).products.get('velox-pace-3')!.offers.FR![0]!
    expect(offer).toMatchObject({
      priceMinor: 99900,
      availability: 'OUT_OF_STOCK',
      priceCheckedAt: '2026-12-20',
    })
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
