# Mon thème Rillova

Point de départ d'un thème pour vos sites Rillova : il passe déjà toutes les règles. Changez son
identifiant et son nom dans `rillova.theme.json`, ses palettes, ses réglages et `theme.css`, puis
importez-le dans Rillova (page « Thèmes »), qui le vérifie avant de vous le proposer pour vos sites.

## Voir le thème en local

Une fois, avec Node 22 ou plus :

```sh
git clone https://github.com/rillova/rillova-themes.git
cd rillova-themes
npm ci
```

Puis, depuis ce dossier, à chaque séance de travail :

```sh
npm run theme:dev -- chemin/vers/mon-theme    # aperçu sur http://localhost:4321, mis à jour à chaque enregistrement
npm run theme:check -- chemin/vers/mon-theme  # les mêmes contrôles qu'à l'import dans Rillova
npm run theme:screenshots -- chemin/vers/mon-theme  # captures de chaque palette (Rillova prend la sienne seul)
```

## Documentation

- `GUIDE.md` : le format et toutes les règles vérifiées.
- `AGENTS.md` : les consignes pour votre IA (Claude, Cursor, Copilot…), lues d'elles-mêmes.
