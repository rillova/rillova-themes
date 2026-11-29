import type { APIRoute } from 'astro'
import { site } from '../lib/context'

/** Robots et moteurs IA autorisés (stratégie GEO), sitemap absolu. */
export const GET: APIRoute = () =>
  new Response(
    `User-agent: *\nAllow: /\n\nSitemap: ${new URL('/sitemap.xml', site().config.domain).href}\n`,
    { headers: { 'Content-Type': 'text/plain; charset=utf-8' } },
  )
