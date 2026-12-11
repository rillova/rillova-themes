import type { APIRoute } from 'astro'
import { site } from '../lib/context'

/**
 * Robots des moteurs de recherche et des assistants IA explicitement autorisés (stratégie GEO), un
 * bloc par robot : une future règle de retrait s'ajoutera par robot sans effet de bord sur les autres.
 */
export const AI_CRAWLERS = [
  'GPTBot',
  'OAI-SearchBot',
  'ChatGPT-User',
  'ClaudeBot',
  'Claude-SearchBot',
  'Claude-User',
  'anthropic-ai',
  'PerplexityBot',
  'Perplexity-User',
  'Google-Extended',
  'Applebot-Extended',
  'CCBot',
] as const

export const GET: APIRoute = () => {
  const sitemap = new URL('/sitemap.xml', site().config.domain).href
  const blocks = ['*', ...AI_CRAWLERS].map((agent) => `User-agent: ${agent}\nAllow: /\n`)
  return new Response(`${blocks.join('\n')}\nSitemap: ${sitemap}\n`, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  })
}
