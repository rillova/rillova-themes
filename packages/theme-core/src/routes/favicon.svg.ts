import type { APIRoute } from 'astro'
import { site } from '../lib/context'
import { escapeHtml } from '../lib/inline'

/**
 * Icône d'onglet par défaut : l'initiale du site sur sa couleur principale (réglage `colors.primary`).
 * Évite une erreur 404 sur chaque page tant que l'utilisateur n'a pas fourni la sienne.
 */
export const GET: APIRoute = () => {
  const { config } = site()
  const color = String(config.theme.settings['colors.primary'] ?? '#0f766e')
  const fill = /^#[0-9a-f]{3,8}$/i.test(color) ? color : '#0f766e'
  const initial = escapeHtml(Array.from(config.name.trim())[0]?.toUpperCase() ?? 'R')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="${fill}"/><text x="32" y="44" font-family="system-ui,sans-serif" font-size="36" font-weight="700" fill="#ffffff" text-anchor="middle">${initial}</text></svg>`
  return new Response(svg, { headers: { 'Content-Type': 'image/svg+xml' } })
}
