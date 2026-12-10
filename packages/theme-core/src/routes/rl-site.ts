import type { APIRoute } from 'astro'
import { site } from 'virtual:rillova/client'

/** Scripts du site (consentement, filtres, sommaire) : un fichier, chargé en différé. */
export const GET: APIRoute = () =>
  new Response(site, { headers: { 'Content-Type': 'text/javascript; charset=utf-8' } })
