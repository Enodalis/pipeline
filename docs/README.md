# Documentation de Pipeline

| Document | Contenu |
|---|---|
| [`INTENT.md`](INTENT.md) | L'intention du produit : périmètre, étapes, règles de relance, critères d'acceptation, hors-périmètre. **Fait foi.** |
| [`lots.md`](lots.md) | Le découpage en lots livrables, avec leurs parcours et leurs critères. Suivi dans les issues GitHub au label `lot`. |
| [`design-options.html`](design-options.html) | Les trois design systems comparés ; l'option 1, Enodalis, est le thème de l'app. À ouvrir dans un navigateur. |

Restent à la racine du dépôt, parce que des outils les y cherchent : `README.md` (affiché par GitHub),
`CLAUDE.md` (chargé par Claude Code) et `AGENTS.md` (recréé par `next dev`). Les règles par couche sont dans
`.claude/rules/`, le process d'un lot dans `.claude/skills/lot/`.
