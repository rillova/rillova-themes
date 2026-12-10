import type { APIRoute } from 'astro'
import { favicon } from 'virtual:rillova/options'
import { site } from '../lib/context'
import { escapeHtml } from '../lib/inline'

/**
 * Icône d'onglet par défaut : l'initiale du site sur sa couleur principale réelle (palette puis
 * réglages), en blanc ou en noir selon ce qui se lit le mieux. Évite une erreur 404 tant que
 * l'utilisateur n'a pas fourni la sienne (site.config.json → brand.favicon).
 */
const HEX = /^#[0-9a-f]{6}$/i

export const GET: APIRoute = () => {
  const { config } = site()
  const background = HEX.test(favicon.background) ? favicon.background : '#0f766e'
  const text = HEX.test(favicon.text) ? favicon.text : '#ffffff'
  const initial = escapeHtml(Array.from(config.name.trim())[0]?.toUpperCase() ?? 'R')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="${background}"/><text x="32" y="44" font-family="system-ui,sans-serif" font-size="36" font-weight="700" fill="${text}" text-anchor="middle">${initial}</text></svg>`
  return new Response(svg, { headers: { 'Content-Type': 'image/svg+xml' } })
}
