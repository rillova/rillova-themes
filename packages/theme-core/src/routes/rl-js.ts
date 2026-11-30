import type { APIRoute } from 'astro'

/**
 * Signal « JavaScript disponible », chargé de façon bloquante dans <head> (quelques octets, fichier
 * séparé : compatible CSP) : les éléments qui n'existent qu'avec JavaScript (filtres) s'affichent dès
 * le premier rendu, sans décaler la page (CLS).
 */
export const GET: APIRoute = () =>
  new Response("document.documentElement.classList.add('rl-js')\n", {
    headers: { 'Content-Type': 'text/javascript; charset=utf-8' },
  })
