/**
 * Scripts du site, compilés en un seul fichier (dist/client/site.js) et servis par le thème sous
 * /_rl/site.js : jamais traités par Astro, dont le build ne retrouve pas les scripts des composants
 * installés dans node_modules. Fichier séparé : compatible avec la CSP (aucun script en ligne).
 * Chaque partie ne fait rien si ses éléments sont absents de la page.
 */
import { initConsent } from '../lib/consent'
import { initFilters } from './filters'
import { initPopovers } from './popovers'
import { initToc } from './toc'

initConsent()
initFilters()
initPopovers()
initToc()
