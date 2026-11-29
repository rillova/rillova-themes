# rillova-themes

Thèmes officiels des sites générés par Rillova et leur socle commun `@rillova/theme-core`.
Dépôt **privé** ; seuls les paquets publiés sur npm sont visibles (licence propriétaire, voir
`LICENSE`).

## Organisation

```
packages/theme-core/   contrat de données (schémas Zod), routes, SEO, i18n, composants par défaut
themes/<thème>/        un thème = présentation uniquement (composants, styles, réglages)
fixtures/              données de démonstration fictives : tous les types de pages et de blocs
```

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
npm run typecheck
npm test              # schémas : données de démonstration valides, cas dangereux refusés
npm run build         # export des JSON Schema
```
