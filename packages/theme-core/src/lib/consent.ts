/**
 * Consentement et chargement des outils de mesure soumis à accord (GA4, Microsoft Clarity), côté
 * navigateur (fichier séparé : compatible CSP). Mode « basique » : aucune balise chargée avant le choix.
 * Choix gardé dans localStorage 6 mois (recommandation CNIL), outil par outil : un outil ajouté au
 * site plus tard fait réapparaître le bandeau, sans annuler les choix déjà faits. Les liens affiliés
 * (`rel="sponsored"`) cliqués deviennent l'évènement GA4 `affiliate_click`, seulement après accord.
 */

const KEY = 'rl-consent'
const VERSION = 2
/** Durée de validité d'un choix : 6 mois. */
export const MAX_AGE_MS = 182 * 24 * 3600 * 1000
/** Durée de vie des cookies GA4 : 13 mois (395 jours), plafond de la CNIL. */
export const COOKIE_MAX_AGE_S = 395 * 24 * 3600

export type Tool = 'ga4' | 'clarity'
export type Choice = { v: number; tools: Partial<Record<Tool, boolean>>; at: number }

type Queue = ((...args: unknown[]) => void) & { q?: unknown[] }
declare global {
  interface Window {
    dataLayer?: unknown[]
    gtag?: (...args: unknown[]) => void
    clarity?: Queue
  }
}

/**
 * Choix encore valide (moins de 6 mois), sinon rien : le bandeau réapparaît. Un choix de la version 1
 * (GA4 seul : `analytics`) est repris tel quel pour GA4.
 */
export function readChoice(raw: string | null, now: number): Choice | null {
  if (!raw) return null
  try {
    const value = JSON.parse(raw) as {
      v?: number
      at?: number
      analytics?: boolean
      tools?: Record<string, unknown>
    }
    if (typeof value.at !== 'number' || now - value.at > MAX_AGE_MS || value.at > now + 60_000)
      return null
    if (value.v === 1 && typeof value.analytics === 'boolean')
      return { v: VERSION, tools: { ga4: value.analytics }, at: value.at }
    if (value.v !== VERSION || typeof value.tools !== 'object' || value.tools === null) return null
    const tools: Partial<Record<Tool, boolean>> = {}
    for (const tool of ['ga4', 'clarity'] as const) {
      if (typeof value.tools[tool] === 'boolean') tools[tool] = value.tools[tool] as boolean
    }
    return { v: VERSION, tools, at: value.at }
  } catch {
    return null
  }
}

/** Un outil du site n'a pas encore de choix enregistré : le bandeau doit être montré. */
export function undecided(choice: Choice | null, configured: Tool[]): boolean {
  return choice === null || configured.some((tool) => typeof choice.tools[tool] !== 'boolean')
}

function storage(): Storage | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

function deleteCookies(match: (name: string) => boolean) {
  const host = location.hostname
  const domains = ['', host, `.${host}`, `.${host.split('.').slice(-2).join('.')}`]
  for (const name of document.cookie.split(';').map((c) => c.split('=')[0]!.trim())) {
    if (!match(name)) continue
    for (const domain of domains) {
      document.cookie = `${name}=; Max-Age=0; path=/${domain ? `; domain=${domain}` : ''}`
    }
  }
}

let ga4Loaded = false
let clarityLoaded = false
/** Mesure GA4 accordée sur cette page (les clics affiliés ne sont envoyés qu'alors). */
let ga4Granted = false

/** Charge GA4 (Consent Mode v2 : mesure accordée, publicité toujours refusée). */
function loadGa4(id: string) {
  window.dataLayer = window.dataLayer ?? []
  const gtag: (...args: unknown[]) => void = function () {
    // gtag attend l'objet « arguments » lui-même, pas un tableau.
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer!.push(arguments)
  }
  window.gtag = gtag
  if (ga4Loaded) {
    gtag('consent', 'update', { analytics_storage: 'granted' })
    return
  }
  ga4Loaded = true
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

function revokeGa4() {
  window.gtag?.('consent', 'update', { analytics_storage: 'denied' })
  deleteCookies((name) => name === '_ga' || name.startsWith('_ga_'))
}

/**
 * Charge Microsoft Clarity avec son API de consentement (consentv2) : mesure accordée, publicité
 * refusée. Appelée une seule fois avec le choix enregistré (recommandation de Microsoft).
 */
function loadClarity(id: string) {
  const clarity: Queue =
    window.clarity ??
    function (...args: unknown[]) {
      ;(clarity.q = clarity.q ?? []).push(args)
    }
  window.clarity = clarity
  clarity('consentv2', { ad_Storage: 'denied', analytics_Storage: 'granted' })
  if (clarityLoaded) return
  clarityLoaded = true
  const script = document.createElement('script')
  script.async = true
  script.src = `https://www.clarity.ms/tag/${encodeURIComponent(id)}`
  document.head.append(script)
}

function revokeClarity() {
  window.clarity?.('consentv2', { ad_Storage: 'denied', analytics_Storage: 'denied' })
  deleteCookies((name) => name === '_clck' || name === '_clsk')
}

/** Clic sur un lien d'achat : évènement `affiliate_click` (si la mesure GA4 est acceptée). */
function trackAffiliateClicks() {
  document.addEventListener('click', (event) => {
    const link = (event.target as Element | null)?.closest?.('a[rel~="sponsored"]')
    if (!(link instanceof HTMLAnchorElement) || !window.gtag || !ga4Granted) return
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
  if (!banner) return
  const ids: Partial<Record<Tool, string>> = {
    ga4: banner.dataset.ga4 || undefined,
    clarity: banner.dataset.clarity || undefined,
  }
  const configured = (Object.keys(ids) as Tool[]).filter((tool) => ids[tool])
  if (configured.length === 0) return
  const open = document.querySelector<HTMLButtonElement>('[data-rl-consent-open]')
  const status = document.querySelector<HTMLElement>('[data-rl-consent-status]')
  const details = banner.querySelector<HTMLElement>('[data-rl-consent-details]')
  const customize = banner.querySelector<HTMLButtonElement>('[data-rl-consent-customize]')
  const store = storage()

  const apply = (tools: Partial<Record<Tool, boolean>>) => {
    if (ids.ga4) {
      ga4Granted = tools.ga4 === true
      if (ga4Granted) loadGa4(ids.ga4)
      else revokeGa4()
    }
    if (ids.clarity) {
      if (tools.clarity === true) loadClarity(ids.clarity)
      else revokeClarity()
    }
  }
  const choose = (tools: Partial<Record<Tool, boolean>>) => {
    const previous = readChoice(store?.getItem(KEY) ?? null, Date.now())
    const merged = { ...previous?.tools, ...tools }
    try {
      store?.setItem(KEY, JSON.stringify({ v: VERSION, tools: merged, at: Date.now() }))
    } catch {
      /* stockage indisponible : le choix vaut pour cette page seulement */
    }
    apply(merged)
    banner.hidden = true
    // Interrupteurs visibles d'emblée (pas de bouton « Personnaliser ») : on les laisse affichés.
    if (details && customize) details.hidden = true
    banner.querySelector<HTMLElement>('.rl-consent__tools')?.removeAttribute('hidden')
    customize?.setAttribute('aria-expanded', 'false')
    if (status) status.textContent = status.dataset.saved ?? ''
    open?.focus()
  }
  // Bannière fixe en bas : la page réserve sa hauteur au défilement, pour que l'élément qui reçoit le
  // focus au clavier ne passe jamais dessous (WCAG 2.4.11).
  const root = document.documentElement
  const reserve = () => {
    root.style.scrollPaddingBottom = banner.hidden ? '' : `${banner.offsetHeight + 16}px`
  }
  if ('ResizeObserver' in window) new ResizeObserver(reserve).observe(banner)
  new MutationObserver(reserve).observe(banner, { attributes: true, attributeFilter: ['hidden'] })
  // Bannière rouverte (« Gérer les cookies ») : Échap la referme sans changer le choix.
  banner.addEventListener('keydown', (event) => {
    if (
      event.key !== 'Escape' ||
      undecided(readChoice(store?.getItem(KEY) ?? null, Date.now()), configured)
    )
      return
    banner.hidden = true
    open?.focus()
  })
  const all = (value: boolean) =>
    Object.fromEntries(configured.map((tool) => [tool, value])) as Partial<Record<Tool, boolean>>

  for (const button of banner.querySelectorAll<HTMLButtonElement>('[data-rl-consent-choice]')) {
    button.addEventListener('click', () => {
      const action = button.dataset.rlConsentChoice
      if (action === 'save') {
        const tools: Partial<Record<Tool, boolean>> = {}
        for (const box of banner.querySelectorAll<HTMLInputElement>(
          'input[data-rl-consent-tool]',
        )) {
          tools[box.dataset.rlConsentTool as Tool] = box.checked
        }
        choose(tools)
      } else {
        choose(all(action === 'accept'))
      }
    })
  }
  customize?.addEventListener('click', () => {
    if (!details) return
    // Cases pré-remplies avec le choix en cours (décochées par défaut : rien n'est accepté d'office).
    const current = readChoice(store?.getItem(KEY) ?? null, Date.now())
    for (const box of banner.querySelectorAll<HTMLInputElement>('input[data-rl-consent-tool]')) {
      box.checked = current?.tools[box.dataset.rlConsentTool as Tool] === true
    }
    details.hidden = false
    // La liste du texte reprendrait les mêmes outils que les cases : masquée pendant le choix détaillé.
    banner.querySelector<HTMLElement>('.rl-consent__tools')?.setAttribute('hidden', '')
    customize.setAttribute('aria-expanded', 'true')
    details.querySelector<HTMLInputElement>('input')?.focus()
  })
  if (open) {
    open.hidden = false
    open.addEventListener('click', () => {
      banner.hidden = false
      banner.querySelector<HTMLButtonElement>('[data-rl-consent-choice]')?.focus()
    })
  }
  trackAffiliateClicks()

  const current = readChoice(store?.getItem(KEY) ?? null, Date.now())
  if (current) apply(current.tools)
  if (undecided(current, configured)) {
    // Affiché une fois les polices du thème prêtes : pas de bascule de police visible (CLS).
    if (document.fonts) void document.fonts.ready.then(() => (banner.hidden = false))
    else banner.hidden = false
  }
}
