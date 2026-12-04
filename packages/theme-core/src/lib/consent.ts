/**
 * Consentement et chargement de GA4 côté navigateur (fichier séparé : compatible CSP). Choix gardé
 * dans localStorage 6 mois (recommandation CNIL), puis redemandé. Les liens affiliés
 * (`rel="sponsored"`) cliqués deviennent l'évènement GA4 `affiliate_click`, seulement après accord.
 */

const KEY = 'rl-consent'
const VERSION = 1
/** Durée de validité d'un choix : 6 mois. */
export const MAX_AGE_MS = 182 * 24 * 3600 * 1000
/** Durée de vie des cookies GA4 : 13 mois (395 jours), plafond de la CNIL. */
export const COOKIE_MAX_AGE_S = 395 * 24 * 3600

export type Choice = { v: number; analytics: boolean; at: number }

type Gtag = (...args: unknown[]) => void
declare global {
  interface Window {
    dataLayer?: unknown[]
    gtag?: Gtag
  }
}

/** Choix encore valide (même version, moins de 6 mois), sinon rien : le bandeau réapparaît. */
export function readChoice(raw: string | null, now: number): Choice | null {
  if (!raw) return null
  try {
    const value = JSON.parse(raw) as Partial<Choice>
    if (value.v !== VERSION || typeof value.analytics !== 'boolean' || typeof value.at !== 'number')
      return null
    if (now - value.at > MAX_AGE_MS || value.at > now + 60_000) return null
    return { v: VERSION, analytics: value.analytics, at: value.at }
  } catch {
    return null
  }
}

function storage(): Storage | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

let loaded = false
/** Mesure accordée sur cette page (les clics affiliés ne sont envoyés qu'alors). */
let granted = false

/** Charge GA4 (Consent Mode v2 : mesure accordée, publicité toujours refusée). */
function loadGa4(id: string) {
  window.dataLayer = window.dataLayer ?? []
  const gtag: Gtag = function () {
    // gtag attend l'objet « arguments » lui-même, pas un tableau.
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer!.push(arguments)
  }
  window.gtag = gtag
  if (loaded) {
    gtag('consent', 'update', { analytics_storage: 'granted' })
    return
  }
  loaded = true
  gtag('consent', 'default', {
    analytics_storage: 'granted',
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
  })
  gtag('js', new Date())
  // Cookies de mesure gardés 13 mois au plus (CNIL), au lieu des 2 ans par défaut de Google.
  gtag('config', id, { cookie_expires: COOKIE_MAX_AGE_S })
  const script = document.createElement('script')
  script.async = true
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`
  document.head.append(script)
}

/** Retrait du consentement : plus aucune mesure, cookies GA supprimés. */
function revoke() {
  window.gtag?.('consent', 'update', { analytics_storage: 'denied' })
  const host = location.hostname
  const domains = ['', host, `.${host}`, `.${host.split('.').slice(-2).join('.')}`]
  for (const name of document.cookie.split(';').map((c) => c.split('=')[0]!.trim())) {
    if (name === '_ga' || name.startsWith('_ga_')) {
      for (const domain of domains) {
        document.cookie = `${name}=; Max-Age=0; path=/${domain ? `; domain=${domain}` : ''}`
      }
    }
  }
}

/** Clic sur un lien d'achat : évènement `affiliate_click` (si la mesure est acceptée). */
function trackAffiliateClicks() {
  document.addEventListener('click', (event) => {
    const link = (event.target as Element | null)?.closest?.('a[rel~="sponsored"]')
    if (!(link instanceof HTMLAnchorElement) || !window.gtag || !granted) return
    let domain = ''
    try {
      domain = new URL(link.href).hostname
    } catch {
      /* adresse invalide : domaine inconnu */
    }
    window.gtag('event', 'affiliate_click', {
      link_url: link.href,
      link_domain: domain,
      merchant: link.dataset.rlMerchant,
      product: link.dataset.rlProduct,
      transport_type: 'beacon',
    })
  })
}

export function initConsent() {
  const banner = document.querySelector<HTMLElement>('[data-rl-consent]')
  const id = banner?.dataset.ga4
  if (!banner || !id) return
  const open = document.querySelector<HTMLButtonElement>('[data-rl-consent-open]')
  const status = document.querySelector<HTMLElement>('[data-rl-consent-status]')
  const store = storage()

  const apply = (analytics: boolean) => {
    granted = analytics
    if (analytics) loadGa4(id)
    else revoke()
  }
  const choose = (analytics: boolean) => {
    try {
      store?.setItem(KEY, JSON.stringify({ v: VERSION, analytics, at: Date.now() }))
    } catch {
      /* stockage indisponible : le choix vaut pour cette page seulement */
    }
    apply(analytics)
    banner.hidden = true
    if (status) status.textContent = status.dataset.saved ?? ''
    open?.focus()
  }

  for (const button of banner.querySelectorAll<HTMLButtonElement>('[data-rl-consent-choice]')) {
    button.addEventListener('click', () => choose(button.dataset.rlConsentChoice === 'accept'))
  }
  if (open) {
    open.hidden = false
    open.addEventListener('click', () => {
      banner.hidden = false
      banner.querySelector<HTMLButtonElement>('[data-rl-consent-choice]')?.focus()
    })
  }
  trackAffiliateClicks()

  const current = readChoice(store?.getItem(KEY) ?? null, Date.now())
  if (current) apply(current.analytics)
  // Affiché une fois les polices du thème prêtes : pas de bascule de police visible (CLS).
  else if (document.fonts) void document.fonts.ready.then(() => (banner.hidden = false))
  else banner.hidden = false
}
