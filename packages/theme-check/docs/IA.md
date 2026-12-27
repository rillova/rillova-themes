<!-- Généré par `npm run docs` (packages/theme-check) depuis le registre des règles : ne pas modifier à la main. -->

# Créer un thème Rillova : page à donner à votre IA

Donnez l’adresse de cette page à votre IA (Claude, ChatGPT, Cursor, Copilot…) avec votre demande,
par exemple : « Crée-moi un thème Rillova élégant pour un site de montres, en suivant cette page. »
Elle contient les consignes, le point de départ et toutes les règles vérifiées par Rillova.

## Point de départ

Pars de ces fichiers du squelette, puis **change l’identifiant (`mon-theme`), le nom et
l’apparence** : le squelette tel quel est refusé à l’import.

- [rillova.theme.json](https://raw.githubusercontent.com/rillova/rillova-themes/main/starter/rillova.theme.json)
- [theme.settings.json](https://raw.githubusercontent.com/rillova/rillova-themes/main/starter/theme.settings.json)
- [theme.css](https://raw.githubusercontent.com/rillova/rillova-themes/main/starter/theme.css)

Livre le thème en archive ZIP (ou dans un dépôt GitHub), à importer dans Rillova, page « Thèmes ».

## Consignes

Tu modifies un thème Rillova : un manifeste (`rillova.theme.json`), des réglages
(`theme.settings.json`), une feuille de styles (`theme.css`) et des polices (`fonts/`). Le détail
du format est dans le guide complet ci-dessous.

### Interdits

- Aucun code : pas de JavaScript, TypeScript, composant Astro ou HTML. Seulement JSON, CSS et polices.
- Aucune ressource externe : pas d’`@import` ni d’`url()` vers un autre domaine (Google Fonts,
  CDN, images distantes). Polices : un paquet Fontsource (`@fontsource/…`) ou `./fonts/…`.
- Pas d’`expression()`, `behavior`, `-moz-binding` ni `javascript:`.
- N’utilise que les jetons `--rl-*` et ceux du thème (`--<id>-*`) ; ne modifie jamais theme-core.
- N’utilise pas les identifiants réservés : folio, labo, cocon, verdict, sceau, core, rillova.

### À respecter

- Contraste d’au moins 4,5:1 entre chaque texte et son fond, dans **chaque** palette.
- Aucune page plus large que l’écran à 390 px : largeurs fluides, `minmax(0, 1fr)`,
  `overflow-wrap: anywhere` pour les longs mots.
- Propriétés logiques (langues de droite à gauche) : `margin-inline-start`, `padding-inline-end`,
  `inset-inline-start`, `text-align: start`.
- Ne masque aucune section principale (`display: none` sur le contenu).

### Méthode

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
Chaque message d’échec cite l’identifiant de la règle ; sa correction est dans le guide complet ci-dessous.

## Guide complet

Un thème Rillova change l’apparence de vos sites d’affiliation : couleurs, polices, formes, mise en
page des cartes et de l’en-tête. Il est **déclaratif** : un manifeste, des réglages, une feuille de
styles et, si besoin, des polices. Il ne contient **aucun code** : toute la structure des pages, le
référencement, l’accessibilité et les scripts viennent de `@rillova/theme-core`, le socle commun à
tous les thèmes.

Rillova vérifie chaque thème avant de vous le proposer : il construit des sites de démonstration
avec votre thème et contrôle chaque page. Ce guide liste toutes les règles vérifiées.

### Les fichiers

```
mon-theme/
├─ rillova.theme.json     manifeste : identifiant, nom, palettes, mise en page
├─ theme.settings.json    réglages proposés dans Rillova (couleurs, arrondis…)
├─ theme.css              feuille de styles
└─ fonts/                 polices du thème (facultatif : .woff2, .woff)
```

Seuls ces fichiers, des captures (`screenshots/*.png`, `.jpg`, `.webp`) et des textes (`.md`,
`.txt`, `LICENSE`) sont acceptés.

### Le manifeste (`rillova.theme.json`)

```json
{
  "id": "mon-theme",
  "name": "Mon thème",
  "contractVersion": 1,
  "layout": { "header": "bar", "card": "stacked" },
  "presets": [
    {
      "id": "classique",
      "label": { "fr": "Classique", "en": "Classic" },
      "tokens": { "--rl-primary": "#2148e0", "--rl-bg": "#ffffff", "--rl-text": "#0b1220" }
    }
  ]
}
```

- `layout.header` : `masthead`, `bar` ou `classic` ; `layout.card` : `stacked`, `row` ou `compact`.
- Chaque palette (`presets`) fixe des jetons CSS ; la première est celle par défaut.

### Les réglages (`theme.settings.json`)

Chaque réglage pilote un jeton CSS et apparaît dans l’écran de personnalisation de Rillova :

```json
{
  "groups": [
    {
      "id": "colors",
      "label": { "fr": "Couleurs", "en": "Colors" },
      "settings": [
        {
          "id": "primary",
          "type": "color",
          "token": "--rl-primary",
          "default": "#2148e0",
          "contrastWith": "--rl-bg",
          "minContrast": 4.5
        },
        {
          "id": "radius",
          "type": "range",
          "token": "--rl-radius",
          "default": 12,
          "min": 0,
          "max": 24,
          "unit": "px"
        }
      ]
    }
  ]
}
```

Types : `color` (couleur `#rrggbb`), `range` (nombre borné avec une unité), `select` (liste de
valeurs CSS).

### Les jetons CSS

Votre feuille de styles utilise les jetons communs `--rl-*`, posés par les palettes et les
réglages, et peut définir ses propres jetons `--<id du thème>-*`. Principaux jetons communs :

| Jeton               | Rôle                                |
| ------------------- | ----------------------------------- |
| `--rl-bg`           | fond des pages                      |
| `--rl-surface`      | fond des cartes et encadrés         |
| `--rl-text`         | texte principal                     |
| `--rl-text-muted`   | texte secondaire                    |
| `--rl-primary`      | couleur principale (liens, accents) |
| `--rl-accent`       | couleur d’accent (badges, repères)  |
| `--rl-border`       | bordures                            |
| `--rl-cta-bg`       | fond des boutons d’achat            |
| `--rl-cta-text`     | texte des boutons d’achat           |
| `--rl-font-heading` | police des titres                   |
| `--rl-font-body`    | police du texte                     |
| `--rl-radius`       | arrondi des cartes                  |

### Les polices

- Une police [Fontsource](https://fontsource.org) : `@import '@fontsource-variable/inter';` —
  Rillova l’installe avec le site, sans rien charger depuis un autre domaine.
- Ou vos fichiers dans `fonts/`, déclarés par `@font-face` avec `url('./fonts/ma-police.woff2')`.

### Voir votre thème en local

Avant tout import, regardez votre thème sur un vrai site, dans votre navigateur. Une fois, avec
Node 22 ou plus, récupérez le dépôt public [rillova-themes](https://github.com/rillova/rillova-themes) :

```sh
git clone https://github.com/rillova/rillova-themes.git
cd rillova-themes
npm ci
```

Puis, depuis ce dossier (par exemple dans le terminal intégré de VS Code ou de Cursor) :

```sh
npm run theme:dev -- chemin/vers/mon-theme
```

Ouvrez <http://localhost:4321> : le site de démonstration (accueil, catégories, fiches produit,
comparatifs, guides, pages légales, deux langues) avec votre thème. Chaque enregistrement met la
page à jour ; une modification de `rillova.theme.json` ou de `theme.settings.json` relance
l’aperçu. Options : `--model budget|comparator|roundups|reviews|niche` (modèle de site),
`--preset <palette>` et `--port <port>`.

### La capture de votre thème

Rillova affiche la capture d’accueil de votre thème sur sa carte (page « Thèmes ») ; sans capture,
une miniature dessinée à ses couleurs. Depuis la même copie du dépôt :

```sh
npm run theme:screenshots -- chemin/vers/mon-theme
```

La commande enregistre l’accueil du site de démonstration, dans chaque palette, en
`screenshots/<palette>-accueil.jpg` (1280 × 800). Rillova affiche celle de la première palette :
JPEG, PNG ou WebP, 600 Ko au plus. Relancez-la quand l’apparence change.

### Vérifier votre thème

Importez votre thème dans Rillova (page « Thèmes ») : une archive ZIP ou l’adresse d’un dépôt
GitHub. Rillova vérifie toutes les règles et affiche le rapport (règle, fichier, ligne) ; corrigez
puis cliquez sur « Revérifier ».

Pour vérifier avant l’import, depuis la même copie du dépôt (la première fois,
`npx playwright install chromium` installe le navigateur des contrôles de rendu) :

```sh
npm run theme:check -- chemin/vers/mon-theme
```

La commande signale chaque règle non respectée avec la correction à faire (`--static` : seulement
les contrôles sans construction, plus rapides).

### Les règles

Une règle **bloquante** empêche d’utiliser le thème tant qu’elle n’est pas corrigée ; un **conseil**
est signalé sans bloquer.

#### Structure du thème

##### Fichiers obligatoires présents — `structure-required`

Bloquante. Rillova lit le manifeste, les réglages et la feuille de styles pour construire le site.

**Correction** : À la racine du thème : rillova.theme.json, theme.settings.json et theme.css.

##### Seulement des données, du CSS et des polices — `structure-allowed-files`

Bloquante. Un thème ne contient aucun code exécutable : rien ne doit pouvoir s'exécuter sur le site ni pendant sa construction.

**Correction** : Gardez uniquement les fichiers .json, .css, les polices (fonts/*.woff2, _.woff), les captures (screenshots/_.png, .jpg, .webp) et les textes (.md, .txt, LICENSE).

##### Taille raisonnable — `structure-size`

Bloquante. Un thème léger se vérifie vite et garde des pages rapides.

**Correction** : Au plus 200 fichiers et 5 Mo au total ; theme.css au plus 300 Ko ; chaque police au plus 500 Ko.

##### Un vrai thème, pas le squelette — `starter-unchanged`

Bloquante. Le squelette n’est qu’un point de départ pour votre IA ou vous : il ne devient pas un thème tel quel.

**Correction** : Donnez au thème son propre identifiant (pas mon-theme) et sa propre apparence dans theme.css.

#### Manifeste

##### Manifeste valide — `manifest-schema`

Bloquante. Le manifeste décrit le thème (identifiant, nom, palettes) selon le contrat de thème.

**Correction** : rillova.theme.json doit respecter le contrat : id, name, contractVersion 1, presets (id, label, tokens).

##### Identifiant libre et lisible — `manifest-id`

Bloquante. L'identifiant devient le nom du dossier du thème dans le dépôt du site ; il ne doit pas imiter un thème officiel.

**Correction** : 2 à 40 caractères : lettres minuscules, chiffres et tirets ; pas folio, labo, cocon, verdict, sceau ni core.

##### Nom affichable — `manifest-name`

Bloquante. Le nom apparaît dans le choix des thèmes.

**Correction** : Un nom de 2 à 40 caractères, sans balise.

##### Mises en page connues — `manifest-layout`

Bloquante. theme-core propose des en-têtes et des cartes prêts à l’emploi ; un thème choisit parmi eux.

**Correction** : layout.header : masthead, bar ou classic ; layout.card : stacked, row ou compact (facultatif).

#### Réglages et couleurs

##### Réglages valides — `settings-schema`

Bloquante. L'écran de personnalisation de Rillova est généré depuis theme.settings.json.

**Correction** : Chaque réglage : id, type (color, range ou select), jeton CSS et valeur par défaut ; identifiants uniques.

##### Jetons CSS du contrat — `tokens-namespace`

Bloquante. Les réglages pilotent les jetons communs --rl-* ou les jetons propres au thème --<id>-*.

**Correction** : Nommez chaque jeton --rl-… (jetons communs) ou --<id du thème>-….

##### Contrastes suffisants dans chaque palette — `contrast`

Bloquante. Un texte peu contrasté est illisible pour une partie des visiteurs (WCAG AA : 4,5:1).

**Correction** : Ajustez les couleurs de la palette signalée jusqu’au rapport demandé.

#### Feuille de styles

##### CSS lisible — `css-syntax`

Bloquante. Une feuille de styles mal formée casse l’affichage du site.

**Correction** : Corrigez l’erreur de syntaxe signalée (accolade, point-virgule, guillemet…).

##### Imports de polices autorisés seulement — `css-import`

Bloquante. Le site ne charge rien depuis un autre domaine (CSP stricte, vie privée, vitesse).

**Correction** : @import seulement pour une police Fontsource (@fontsource/… ou @fontsource-variable/…) ou un fichier ./fonts/….css du thème.

##### Aucune ressource externe — `css-url`

Bloquante. Toute ressource vient du site lui-même : une adresse externe serait bloquée par la CSP et pisterait les visiteurs.

**Correction** : url() seulement vers ./fonts/… (polices du thème) ou une petite image data:image/svg+xml (4 Ko au plus).

##### Aucune construction CSS dangereuse — `css-dangerous`

Bloquante. Certaines constructions anciennes exécutent du code ou chargent des composants.

**Correction** : Retirez expression(), behavior, -moz-binding et toute mention javascript:.

##### Propriétés logiques (langues de droite à gauche) — `css-logical`

Conseil. Les sites existent en arabe ou en hébreu : left/right ne s’inversent pas, inline-start/end si.

**Correction** : Préférez margin-inline-start, padding-inline-end, inset-inline-start, text-align: start…

#### Rendu des pages (après construction)

##### Le site se construit — `build`

Bloquante. Rillova construit chaque site avec le thème : une erreur bloque la mise en ligne.

**Correction** : Corrigez l’erreur de construction indiquée (souvent une police Fontsource introuvable ou un fichier de police absent).

##### Toutes les pages sont rendues — `pages-rendered`

Bloquante. Chaque modèle de site doit produire ses pages (accueil, catégories, fiches, comparatifs, guides, pages légales).

**Correction** : Le thème ne doit masquer aucun contenu : vérifiez qu’aucune règle CSS ne cache les sections principales (display: none).

##### Aucune ressource bloquée par la CSP — `csp-violation`

Bloquante. Le site applique une politique de sécurité stricte : ce qu’elle bloque ne s’affiche pas chez les visiteurs.

**Correction** : Retirez la ressource signalée ou servez-la depuis le thème (polices dans fonts/).

##### Accessibilité (WCAG A et AA) — `a11y-axe`

Bloquante. Chaque visiteur, y compris avec un lecteur d’écran ou une vue réduite, doit pouvoir lire et utiliser le site.

**Correction** : Corrigez le défaut signalé (contraste, élément masqué, focus invisible…) dans theme.css ou les couleurs de la palette.

##### Aucun débordement sur mobile — `mobile-overflow`

Bloquante. Une page plus large que l’écran oblige à faire défiler de côté : le contenu devient difficile à lire.

**Correction** : Utilisez des largeurs fluides (max-inline-size: 100 %, minmax(0, 1fr)) et laissez les longs mots se couper (overflow-wrap: anywhere).
