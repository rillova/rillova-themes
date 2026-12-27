<!-- Généré par `npm run docs` (packages/theme-check) depuis le registre des règles : ne pas modifier à la main. -->

# Thème Rillova : consignes pour l’IA

Tu modifies un thème Rillova : un manifeste (`rillova.theme.json`), des réglages
(`theme.settings.json`), une feuille de styles (`theme.css`) et des polices (`fonts/`). Le détail
du format est dans GUIDE.md.

## Interdits

- Aucun code : pas de JavaScript, TypeScript, composant Astro ou HTML. Seulement JSON, CSS et polices.
- Aucune ressource externe : pas d’`@import` ni d’`url()` vers un autre domaine (Google Fonts,
  CDN, images distantes). Polices : un paquet Fontsource (`@fontsource/…`) ou `./fonts/…`.
- Pas d’`expression()`, `behavior`, `-moz-binding` ni `javascript:`.
- N’utilise que les jetons `--rl-*` et ceux du thème (`--<id>-*`) ; ne modifie jamais theme-core.
- N’utilise pas les identifiants réservés : folio, labo, cocon, verdict, sceau, core, rillova.

## À respecter

- Contraste d’au moins 4,5:1 entre chaque texte et son fond, dans **chaque** palette.
- Aucune page plus large que l’écran à 390 px : largeurs fluides, `minmax(0, 1fr)`,
  `overflow-wrap: anywhere` pour les longs mots.
- Propriétés logiques (langues de droite à gauche) : `margin-inline-start`, `padding-inline-end`,
  `inset-inline-start`, `text-align: start`.
- Ne masque aucune section principale (`display: none` sur le contenu).

## Méthode

Depuis une copie du dépôt rillova-themes (`git clone https://github.com/rillova/rillova-themes.git`,
puis `npm ci` une fois, Node 22 ou plus) :

1. Lance l’aperçu local et laisse-le tourner ; montre l’adresse à l’utilisateur
   (<http://localhost:4321>) : chaque enregistrement met la page à jour.

   ```sh
   npm run theme:dev -- chemin/vers/le-theme
   ```

2. Après chaque modification, lance la vérification et corrige jusqu’à ce que tout passe ; sinon,
   l’utilisateur importe le thème dans Rillova, qui affiche le même rapport (première fois :
   `npx playwright install chromium`).

   ```sh
   npm run theme:check -- chemin/vers/le-theme
   ```

3. Quand tout passe, prends les captures (livrées avec le thème, dans `screenshots/`) :

   ```sh
   npm run theme:screenshots -- chemin/vers/le-theme
   ```

Règles bloquantes : `structure-required`, `structure-allowed-files`, `structure-size`, `manifest-schema`, `manifest-id`, `starter-unchanged`, `manifest-name`, `manifest-layout`, `settings-schema`, `tokens-namespace`, `contrast`, `css-syntax`, `css-import`, `css-url`, `css-dangerous`, `build`, `pages-rendered`, `csp-violation`, `a11y-axe`, `mobile-overflow`.
Conseils : `css-logical`.
Chaque message d’échec cite l’identifiant de la règle ; sa correction est dans GUIDE.md.
