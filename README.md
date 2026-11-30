# rillova-themes

Thèmes officiels des sites générés par Rillova et leur socle commun `@rillova/theme-core`.
Dépôt **privé** ; seuls les paquets publiés sur npm sont visibles (licence propriétaire, voir
`LICENSE`).

## Organisation

```
packages/theme-core/   contrat de données (schémas Zod), routes, SEO, i18n, composants par défaut
themes/<thème>/        un thème = présentation uniquement (composants, styles, réglages, palettes)
                       folio : éditorial premium, esprit grand magazine (Encre, Bordeaux, Marine, Nuit)
fixtures/              données de démonstration fictives : catalogue commun (catalog/), pages
                       communes (pages-common/) et un mini-site par modèle (sites/<modèle>/),
                       assemblés par scripts/fixtures.mjs
sites/demo/            site de démonstration : exactement ce que contient le dépôt d'un utilisateur
                       (astro.config.mjs d'une ligne + données), construit en CI
```

## Fonctionnement

`@rillova/theme-core` est une **intégration Astro**. Le site d'un utilisateur la déclare en une
ligne ; elle valide toutes les données au démarrage (contrat + références croisées : produits,
catégories, auteurs, plafond des pages budget, adresses uniques), injecte une route par page,
`robots.txt`, `sitemap.xml` (variantes de langue), `llms.txt`, la page 404, et écrit `_headers`
(CSP limitée aux origines réellement utilisées, HSTS). Un thème remplace les composants qu'il veut
(`Layout`, `Header`, `Footer`, `ProductCard`, `ComparisonTable`, `OfferButtons`, `RatingBox`,
`ProsCons`) ; les autres viennent de `theme-core`.

État : gabarits complets pour les neuf types de pages, filtres et tri des pages catégorie
(amélioration progressive : liste complète sans JavaScript), Lighthouse en CI (100 en
accessibilité, bonnes pratiques et SEO ; performance ≥ 95). Le build **échoue** si une page contient
un script, un style ou un gestionnaire d'événement en ligne (bloqués par la CSP).

Publication : `src/index.ts` est compilé en `dist/index.js` (`npm run build`) ; les composants et
modules qu'ils importent sont publiés en source, avec les JSON Schema du contrat (`dist/schemas`).
Paquet vérifié par une installation depuis l'archive `npm pack` dans un projet vierge.
`RILLOVA_SITE_URL` remplace le domaine du site au build (aperçus, tests).

Modèles de sites (`model` de `site.config.json`) : l'accueil change selon le modèle (comparateur :
comparatifs et classement ; budget : tranches de prix ; tops et guides : une page à la une puis une
grille ; tests : derniers tests et mieux notés ; niche : un produit en vedette), à partir des mêmes
données (`featured`). Chaque thème est vérifié sur les cinq.

Réglages d'un thème : valeurs par défaut (`theme.settings.json`) → palette du manifeste
(`rillova.theme.json`) → réglages de l'utilisateur (`site.config.json`). `theme-core` les écrit
dans un fichier CSS généré (aucun style en ligne), calcule les textes posés sur les couleurs
principale et d'accent, et **fait échouer le build** si un contraste est insuffisant (texte ≥ 4,5:1,
contours ≥ 3:1) ou si une valeur sort de ce que le thème autorise.

Références (dépôt `rillova/rillova`) : `docs/theme-contract.md` (contrat v1),
`docs/theme-reference.md` (bonnes pratiques et sources), `docs/quality-playbook.md`.

## Contrat de données

Les schémas sont écrits **une seule fois**, en Zod, dans `packages/theme-core/src/schemas`. Ils
valident les données au build du site et sont exportés en JSON Schema (`npm run build`, dossier
`dist/schemas`) pour que Rillova valide les fichiers avant de les écrire dans le dépôt d'un site.

Les règles qui croisent plusieurs champs (rangs et produits uniques dans une sélection, 2 à 4
produits dans un comparatif, plafond de prix d'une page budget) ne s'expriment pas en JSON Schema :
elles sont vérifiées par Zod au build et **doivent être reproduites côté Rillova**.

## Commandes

```
npm install
npm run format        # Prettier
npm run typecheck     # TypeScript + astro check (composants)
npm test              # schémas, chargement du site, rendu sûr, CSP
npm run build         # export des JSON Schema + construction du site de démo
npm run lighthouse    # Lighthouse sur les cinq modèles de sites (seuils de lighthouserc.cjs)
DEMO_MODEL=niche npm run dev -w rillova-demo-site   # site de démo d'un modèle (après npm run build)
```
