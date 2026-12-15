---
paths:
  - "src/app/**"
  - "src/components/**"
  - "src/cli/**"
  - "_test/app/**"
  - "_test/components/**"
  - "_test/cli/**"
---

# Couche présentation

Routes Next (`src/app/`), composants (`src/components/`) et CLI de l'agent (`src/cli/`). La CLI est une
seconde porte d'entrée : elle suit les mêmes règles d'accès (services seulement) ; les règles de style
ci-dessous ne concernent que l'écran.

## Règles

- **N'appelle que la couche service.** Une page, un composant ou une Server Action obtient et modifie les
  données uniquement par une fonction de `src/services/`. Les services prêts à l'emploi, déjà branchés sur
  la base, viennent de `src/services/container.ts`. Jamais d'import de `src/data/`, ni d'accès à la base,
  au driver ou au fichier de base. Les types de données dont l'écran a besoin sont réexportés par le service.
- **Aucune règle métier.** Pas de calcul de date de relance, de mise en sommeil ni de traitement des
  « opposés » dans un composant : l'écran affiche ce que le service renvoie.
- **N'utilise que les composants du design system.** Boutons, champs, listes déroulantes, badges et cartes
  viennent de `src/components/ui/`. Pas de `<button>`, `<input>`, `<select>` ou `<textarea>` nus hors de
  `ui/`. Un composant manquant s'ajoute avec `pnpm dlx shadcn@latest add <nom>`, puis s'ajuste au thème.
- **Aucune couleur en dur.** Les couleurs viennent uniquement des jetons du thème (`globals.css`) :
  `bg-primary`, `text-muted-foreground`, `border-border`, `bg-relance`, `bg-won`, `bg-stage-1` à
  `bg-stage-5`, `bg-stage-off`, `text-destructive`… Interdits :
  - les codes couleur (`#2E49E6`, `rgb()`, `oklch()`…) dans les classes, les `style` et les valeurs entre
    crochets (`bg-[#…]`) ;
  - la palette brute de Tailwind (`bg-blue-600`, `text-gray-500`, `bg-white`, `text-black`).

  Une couleur qui manque devient d'abord un jeton dans `globals.css`.
- **Polices du thème uniquement** : `font-heading` pour les titres, `font-sans` pour le texte, `font-mono`
  pour les chiffres (SIREN, dates, CA).
- **Style uniquement par les classes Tailwind**, écrites dans le JSX. Pas d'autre fichier CSS que
  `src/app/globals.css`, pas de CSS modules, pas d'attribut `style` (sauf une valeur calculée à
  l'exécution, comme une largeur en pourcentage). Pas de `@apply` hors de `globals.css`.
- **Classes conditionnelles avec `cn()`** de `@/lib/utils`, jamais par concaténation de chaînes.
- **L'échelle du thème d'abord** : espacements et tailles de l'échelle Tailwind, angles en `rounded-sm`,
  `rounded-md` ou `rounded-lg` (calculés depuis `--radius`). Une valeur entre crochets (`text-[15px]`)
  seulement si l'échelle n'a pas d'équivalent, et jamais pour une couleur.
- **Tailwind 4 se configure en CSS** : il n'y a pas de `tailwind.config.js`. Un nouveau jeton (couleur,
  police, rayon) s'ajoute dans `@theme` et `:root` de `globals.css`, pas dans un composant.
- `src/components/ui/` est le design system lui-même : ces fichiers ne s'éditent que pour l'ajuster au thème.

## Comment vérifier

1. `pnpm lint` passe. La règle `no-restricted-imports` bloque tout import de `src/data/` depuis la présentation.
2. Aucun code couleur hors du thème (doit ne rien renvoyer) :
   `rg -n "#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(|oklch\(" src/app src/components -g "!src/app/globals.css" -g "!src/components/ui/**"`
3. Aucune classe de la palette brute de Tailwind (doit ne rien renvoyer) :
   `rg -n "\b(bg|text|border|ring|fill|stroke|outline|from|via|to|decoration|shadow)-(white|black|(slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3})\b" src/app src/components -g "!src/components/ui/**"`
4. Aucun contrôle natif hors du design system (doit ne rien renvoyer) :
   `rg -n "<(button|input|select|textarea)[\s>]" src/app src/components -g "!src/components/ui/**"`
5. Les imports internes de la présentation ne viennent que de `@/services/`, `@/components/` et
   `@/lib/utils` :
   `rg -n "from \"@/" src/app src/components -g "!src/components/ui/**"`
6. Pas d'autre feuille de style que le thème (doit ne rien renvoyer) :
   `git ls-files "src/**/*.css" | grep -vx "src/app/globals.css"`
7. Pas d'attribut `style` (chaque résultat doit être une valeur calculée à l'exécution) :
   `rg -n "style=\{" src/app src/components -g "!src/components/ui/**"`
