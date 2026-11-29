# rillova-themes

Thèmes des sites d'affiliation générés par Rillova (dépôt du SaaS : `rillova/rillova`, dossier local
`../web-river`). Le **contrat de thème** (`../web-river/docs/theme-contract.md`) et le **référentiel
des thèmes** (`../web-river/docs/theme-reference.md`) font foi : les lire avant toute modification,
et les mettre à jour dans le dépôt du SaaS quand une décision change.

## Règles

- `theme-core` porte tout ce qui n'est pas visuel (routes, SEO, JSON-LD, i18n, consentement, liens
  affiliés `rel="sponsored noopener"`, mention d'affiliation) ; un thème ne fait que la présentation
  et n'utilise que les jetons `--rl-*`. Un correctif dans `theme-core` corrige tous les sites : niveau
  d'exigence d'une fondation.
- Données : schémas Zod dans `packages/theme-core/src/schemas`, source unique ; toute évolution
  incompatible = nouvelle `CONTRACT_VERSION` + migration.
- Zéro JavaScript par défaut sur les sites ; jamais de script tiers dans un thème ; images des
  marchands en `<img>` simple (mode `remote`), jamais téléchargées.
- Le playbook qualité du SaaS (`../web-river/docs/quality-playbook.md`) s'applique : SEO/GEO,
  accessibilité (clavier, contrastes mesurés), performance (LCP ≤ 2,5 s, INP ≤ 200 ms, CLS ≤ 0,1),
  sécurité (CSP). Revue performance, sécurité, ergonomie et accessibilité avant toute livraison.
- Textes d'interface jamais en dur (dictionnaires de `theme-core`), propriétés CSS logiques (RTL).
- Données de démonstration fictives uniquement (aucune marque ni prix réels présentés comme vrais).

## Git

Jamais de commit ni de push sans l'accord explicite de l'utilisateur, à chaque fois.
