#!/usr/bin/env node
/**
 * Prix Amazon récupérés par la Creators API, lancé par la construction quotidienne du site (GitHub
 * Actions du dépôt de l'utilisateur) avant `astro build`. Usage :
 *   node node_modules/@rillova/theme-core/scripts/amazon-prices.mjs <dossier content>
 *
 * - Identifiants lus dans l'environnement (secrets du dépôt, jamais affichés) :
 *   AMAZON_CREATORS_CLIENT_ID, AMAZON_CREATORS_CLIENT_SECRET, AMAZON_PARTNER_TAG,
 *   AMAZON_CREDENTIAL_VERSION (facultatif : 3.1 Amérique, 3.2 Europe par défaut, 3.3 Asie).
 * - Écrit <content>/amazon-prices.json (jamais commité, gardé d'un jour à l'autre par le cache de
 *   GitHub Actions) : les prix trouvés remplacent les anciens, les autres sont gardés (dernier prix
 *   connu). Le thème les affiche à la place du prix saisi dans la fiche.
 * - Ne fait jamais échouer la construction : sans identifiants ou en cas d'erreur, rien ne change.
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

export const PRICES_FILE = 'amazon-prices.json'
const GET_ITEMS = 'https://creatorsapi.amazon/catalog/v1/getItems'
const TOKEN_URLS = {
  3.1: 'https://api.amazon.com/auth/o2/token',
  3.2: 'https://api.amazon.co.uk/auth/o2/token',
  3.3: 'https://api.amazon.co.jp/auth/o2/token',
}
/** Place de marché Amazon de chaque marché d'un site. */
export const MARKETPLACES = {
  FR: 'www.amazon.fr',
  BE: 'www.amazon.com.be',
  DE: 'www.amazon.de',
  ES: 'www.amazon.es',
  IT: 'www.amazon.it',
  NL: 'www.amazon.nl',
  GB: 'www.amazon.co.uk',
  SE: 'www.amazon.se',
  PL: 'www.amazon.pl',
  US: 'www.amazon.com',
  CA: 'www.amazon.ca',
}
const LANGUAGES = { FR: 'fr_FR', BE: 'fr_BE', DE: 'de_DE', ES: 'es_ES', IT: 'it_IT', NL: 'nl_NL' }
/** Au plus 10 ASIN par requête, une requête par seconde (quota de départ). */
const BATCH = 10
const PAUSE_MS = 1100

/** Offres Amazon des fiches produit (celles qui ont un ASIN), par marché. */
export function amazonOffers(contentDir) {
  const dir = join(contentDir, 'products')
  const byMarket = new Map()
  if (!existsSync(dir)) return byMarket
  for (const name of readdirSync(dir)
    .filter((n) => n.endsWith('.json'))
    .sort()) {
    let product
    try {
      product = JSON.parse(readFileSync(join(dir, name), 'utf8'))
    } catch {
      continue
    }
    for (const [market, offers] of Object.entries(product.offers ?? {})) {
      if (!MARKETPLACES[market]) continue
      for (const offer of offers) {
        if (typeof offer.asin !== 'string' || !/^[A-Z0-9]{10}$/.test(offer.asin)) continue
        if (!byMarket.has(market)) byMarket.set(market, new Set())
        byMarket.get(market).add(offer.asin)
      }
    }
  }
  return byMarket
}

const AVAILABILITY = {
  IN_STOCK: 'IN_STOCK',
  IN_STOCK_SCARCE: 'IN_STOCK',
  PREORDER: 'PREORDER',
  OUT_OF_STOCK: 'OUT_OF_STOCK',
  UNAVAILABLE: 'OUT_OF_STOCK',
}

/** Montant en unités mineures selon la devise (JPY : 0 décimale, EUR : 2). */
function toMinor(amount, currency) {
  const digits =
    new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions()
      .maximumFractionDigits ?? 2
  return Math.round(amount * 10 ** digits)
}

/**
 * Prix d'une réponse getItems : offre gagnante (Buy Box) sinon la première, par ASIN. La
 * documentation nomme le conteneur itemsResult ou itemResults : les deux sont lus.
 */
export function parseItems(response, market, today) {
  const items = response?.itemsResult?.items ?? response?.itemResults?.items ?? []
  const prices = {}
  for (const item of items) {
    const listings = item?.offersV2?.listings ?? []
    const listing = listings.find((l) => l?.isBuyBoxWinner) ?? listings[0]
    const money = listing?.price?.money
    if (
      !item?.asin ||
      typeof money?.amount !== 'number' ||
      !/^[A-Z]{3}$/.test(money?.currency ?? '')
    )
      continue
    prices[`${market}:${item.asin}`] = {
      priceMinor: toMinor(money.amount, money.currency),
      currency: money.currency,
      availability: AVAILABILITY[listing?.availability?.type] ?? 'UNKNOWN',
      checkedAt: today,
    }
  }
  return prices
}

/** Prix précédents (cache), remplacés par ceux trouvés aujourd'hui ; les autres sont gardés. */
export function mergePrices(previous, found) {
  return { version: 1, prices: { ...(previous?.prices ?? {}), ...found } }
}

function readPrevious(path) {
  try {
    const data = JSON.parse(readFileSync(path, 'utf8'))
    return data?.version === 1 && typeof data.prices === 'object' ? data : null
  } catch {
    return null
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function token(env) {
  const url = TOKEN_URLS[env.AMAZON_CREDENTIAL_VERSION ?? '3.2'] ?? TOKEN_URLS['3.2']
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'User-Agent': 'Agent/Rillova' },
    body: JSON.stringify({
      grant_type: 'client_credentials',
      client_id: env.AMAZON_CREATORS_CLIENT_ID,
      client_secret: env.AMAZON_CREATORS_CLIENT_SECRET,
      scope: 'creatorsapi::default',
    }),
  })
  if (!response.ok) throw new Error(`jeton refusé (HTTP ${response.status})`)
  const body = await response.json()
  if (typeof body.access_token !== 'string') throw new Error('jeton absent de la réponse')
  return body.access_token
}

async function getItems(access, marketplace, market, asins, partnerTag) {
  const body = {
    itemIds: asins,
    itemIdType: 'ASIN',
    marketplace,
    partnerTag,
    condition: 'Any',
    resources: [
      'offersV2.listings.price',
      'offersV2.listings.availability',
      'offersV2.listings.isBuyBoxWinner',
    ],
    ...(LANGUAGES[market] ? { languagesOfPreference: [LANGUAGES[market]] } : {}),
  }
  for (let attempt = 1; attempt <= 2; attempt++) {
    const response = await fetch(GET_ITEMS, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${access}`,
        'x-marketplace': marketplace,
        // Règles des « agents » de la licence Amazon : le logiciel s'identifie.
        'User-Agent': 'Agent/Rillova',
      },
      body: JSON.stringify(body),
    })
    if (response.ok) return response.json()
    if (response.status === 404) return {}
    if (response.status === 429 && attempt === 1) {
      const wait = Number((await response.json().catch(() => ({}))).retryAfterSeconds ?? 5)
      await sleep(Math.min(wait, 60) * 1000)
      continue
    }
    const error = await response.json().catch(() => ({}))
    throw new Error(
      `getItems refusé (HTTP ${response.status}${error.reason ? `, ${error.reason}` : ''})`,
    )
  }
  return {}
}

/** Récupère les prix et écrit le fichier ; renvoie un résumé (jamais de secret). */
export async function run(
  contentDir,
  env = process.env,
  today = new Date().toISOString().slice(0, 10),
) {
  const path = join(contentDir, PRICES_FILE)
  const previous = readPrevious(path)
  if (
    !env.AMAZON_CREATORS_CLIENT_ID ||
    !env.AMAZON_CREATORS_CLIENT_SECRET ||
    !env.AMAZON_PARTNER_TAG
  ) {
    if (previous) writeFileSync(path, JSON.stringify(previous))
    return 'Prix Amazon : pas d’identifiants Creators API, prix des fiches (ou derniers prix connus) gardés.'
  }
  const offers = amazonOffers(contentDir)
  const total = [...offers.values()].reduce((n, set) => n + set.size, 0)
  let found = {}
  let error = ''
  try {
    if (total > 0) {
      const access = await token(env)
      for (const [market, set] of offers) {
        const asins = [...set]
        for (let i = 0; i < asins.length; i += BATCH) {
          if (i > 0 || Object.keys(found).length > 0) await sleep(PAUSE_MS)
          const response = await getItems(
            access,
            MARKETPLACES[market],
            market,
            asins.slice(i, i + BATCH),
            env.AMAZON_PARTNER_TAG,
          )
          found = { ...found, ...parseItems(response, market, today) }
        }
      }
    }
  } catch (e) {
    error = e instanceof Error ? e.message : 'erreur inconnue'
  }
  writeFileSync(path, JSON.stringify(mergePrices(previous, found)))
  const count = Object.keys(found).length
  return error
    ? `Prix Amazon : ${count}/${total} récupérés avant l’erreur « ${error} » ; derniers prix connus gardés pour les autres.`
    : `Prix Amazon : ${count}/${total} récupérés.`
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dir = process.argv[2] ?? 'content'
  run(dir)
    .then((summary) => console.log(summary))
    .catch(() => console.log('Prix Amazon : récupération impossible, prix précédents gardés.'))
}
