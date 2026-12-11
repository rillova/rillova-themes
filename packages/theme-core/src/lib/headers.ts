import type { SiteData } from './site'

/**
 * Origines des images servies par les marchands (mode « remote »), de la plus utilisée à la moins
 * utilisée : autorisées par la CSP, et connexion ouverte d'avance vers les principales (vitesse).
 */
export function remoteImageOrigins(site: SiteData): string[] {
  const counts = new Map<string, number>()
  for (const product of site.products.values()) {
    for (const image of product.images) {
      if (image.mode === 'remote' && image.url.startsWith('https://')) {
        const origin = new URL(image.url).origin
        counts.set(origin, (counts.get(origin) ?? 0) + 1)
      }
    }
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([origin]) => origin)
}

/**
 * En-têtes de sécurité du site (fichier _headers de Cloudflare Pages), construits depuis les données :
 * CSP stricte, avec seulement les origines réellement utilisées (images des marchands, mesure
 * d'audience choisie). Aucun style ni script en ligne.
 */
export function securityHeaders(site: SiteData): string {
  const imageOrigins = new Set(remoteImageOrigins(site))
  const scripts = ["'self'"]
  const connect = ["'self'"]
  if (site.config.analytics.cloudflare) {
    scripts.push('https://static.cloudflareinsights.com')
    connect.push('https://cloudflareinsights.com')
  }
  const images = [...imageOrigins].sort()
  if (site.config.analytics.ga4) {
    // Origines de GA4 selon le guide CSP de Google (chargé seulement après consentement).
    scripts.push('https://*.googletagmanager.com')
    connect.push(
      'https://*.google-analytics.com',
      'https://*.analytics.google.com',
      'https://*.googletagmanager.com',
    )
    images.push('https://*.google-analytics.com', 'https://*.googletagmanager.com')
  }
  if (site.config.analytics.clarity) {
    scripts.push('https://www.clarity.ms', 'https://*.clarity.ms')
    connect.push('https://*.clarity.ms')
  }
  const csp = [
    "default-src 'self'",
    `script-src ${scripts.join(' ')}`,
    "style-src 'self'",
    `img-src 'self' data: ${images.join(' ')}`.trim(),
    "font-src 'self'",
    `connect-src ${connect.join(' ')}`,
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
    'upgrade-insecure-requests',
  ].join('; ')
  // HSTS sans includeSubDomains : le domaine appartient à l'utilisateur, qui peut avoir d'autres
  // sous-domaines encore en HTTP (Rillova n'en est pas maître).
  return `/*
  Content-Security-Policy: ${csp}
  Strict-Transport-Security: max-age=31536000
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=()

/_astro/*
  Cache-Control: public, max-age=31536000, immutable

/_rl/*
  Cache-Control: public, max-age=31536000, immutable

/brand/*
  Cache-Control: public, max-age=31536000, immutable
`
}
