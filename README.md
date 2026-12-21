# rillova-themes

Thèmes officiels des sites générés par Rillova et leur socle commun `@rillova/theme-core`.
Dépôt **privé** ; seuls les paquets publiés sur npm sont visibles (licence propriétaire, voir
`LICENSE`).

## Organisation

```
packages/theme-core/   contrat de données (schémas Zod), routes, SEO, i18n, composants par défaut
themes/<thème>/        un thème = présentation uniquement (composants, styles, réglages, palettes)
                       folio : éditorial premium, esprit grand magazine (Encre, Bordeaux, Marine, Nuit)
                       labo : moderne, orienté données (Cobalt, Sarcelle, Indigo, Minuit, Carbone)
                       cocon : lifestyle doux, formes arrondies (Sauge, Poudre, Lavande, Veillée)
                       verdict : banc d'essai qui tranche (Ardoise, Signal, Ambre, Prune, Charbon)
                       sceau : recommandation qui rassure (Porcelaine, Menthe, Rosé, Encre, Velours)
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
DEMO_THEME=labo npm run lighthouse   # Lighthouse d'un thème sur les cinq modèles (seuils de lighthouserc.cjs)
npm run screenshots   # captures des thèmes (dernière version, montrées dans Rillova), après npm run build
npm run release:check # paquets (.tgz) des versions absentes de npm, préparés dans .release-check/ sans rien publier
DEMO_THEME=cocon DEMO_MODEL=niche npm run dev -w rillova-demo-site   # démo d'un thème et d'un modèle (après npm run build)
```

## Publication sur npm

Paquets **publics** sous `@rillova` (licence propriétaire) : `@rillova/theme-core` et
`@rillova/theme-*`. Un site est figé sur une version de thème ; une nouvelle version lui est
proposée par une PR, jamais imposée. Une version publiée ne se modifie plus : on en publie une
nouvelle.

**Nouvelle version** : monter la version des paquets modifiés (`npm version patch|minor -w <paquet>`).
Si le core change, chaque thème doit dépendre de la nouvelle version exacte du core et monter sa
propre version ; le script de publication refuse sinon.

**Publier** : onglet Actions → « Publication npm » → Run workflow (décocher « Essai seulement »).
Contrôles complets, puis publication des seules versions absentes du registre, sans jeton (trusted
publishing). Pas de provenance : npm ne l'accepte que pour un dépôt public.

**Première publication** (une seule fois, les paquets n'existant pas encore sur npm) :

1. `npm login` (compte membre de l'organisation `rillova`, double authentification active).
2. `npm run release:check`, puis `npm publish --access public <fichier>` pour chaque paquet de
   `.release-check/`, dans l'ordre de leur numéro (le core d'abord).
3. Sur npmjs.com, pour chacun des quatre paquets : Settings → Trusted Publisher → GitHub Actions,
   organisation `rillova`, dépôt `rillova-themes`, workflow `publish.yml`, « Allow npm publish » coché. Puis, dans Settings →
   Publishing access, exiger la double authentification et interdire les jetons.
