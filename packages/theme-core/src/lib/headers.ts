import type { SiteData } from './site'

/**
 * En-têtes de sécurité du site (fichier _headers de Cloudflare Pages), construits depuis les données :
 * CSP stricte, avec seulement les origines réellement utilisées (images des marchands, mesure
 * d'audience choisie). Aucun style ni script en ligne.
 */
export function securityHeaders(site: SiteData): string {
  const imageOrigins = new Set<string>()
  for (const product of site.products.values()) {
    for (const image of product.images) {
      if (image.mode === 'remote' && image.url.startsWith('https://')) {
        imageOrigins.add(new URL(image.url).origin)
      }
    }
  }
  const scripts = ["'self'"]
  const connect = ["'self'"]
  if (site.config.analytics.cloudflare) {
    scripts.push('https://static.cloudflareinsights.com')
    connect.push('https://cloudflareinsights.com')
  }
  if (site.config.analytics.ga4) {
    scripts.push('https://www.googletagmanager.com')
    connect.push('https://*.google-analytics.com', 'https://*.analytics.google.com')
  }
  if (site.config.analytics.clarity) {
    scripts.push('https://www.clarity.ms', 'https://*.clarity.ms')
    connect.push('https://*.clarity.ms')
  }
  const csp = [
    "default-src 'self'",
    `script-src ${scripts.join(' ')}`,
    "style-src 'self'",
    `img-src 'self' data: ${[...imageOrigins].sort().join(' ')}`.trim(),
    "font-src 'self'",
    `connect-src ${connect.join(' ')}`,
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
    'upgrade-insecure-requests',
  ].join('; ')
  return `/*
  Content-Security-Policy: ${csp}
  Strict-Transport-Security: max-age=31536000; includeSubDomains
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=()

/_astro/*
  Cache-Control: public, max-age=31536000, immutable
`
}
