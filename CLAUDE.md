# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Lis docs/INTENT.md avant tout travail

@AGENTS.md

## Projet

CRM de prospection mono-utilisateur pour Enodalis, sur le PC (SQLite) et en production sur Turso, avant un
déploiement sur Vercel. **`docs/INTENT.md` fait foi** : périmètre, étapes du pipeline, règles de relance,
critères d'acceptation et hors-périmètre. Le lire avant toute fonctionnalité. Avant tout déploiement sur Vercel
(sans authentification, par décision d'INTENT.md) : la checklist `docs/deploiement.md`.

État actuel : les 6 lots de `docs/lots.md` sont livrés (ajout manuel par nom ou SIREN ; compteurs par étape,
liste triée, fiche dépliée, changement d'étape, date de démarrage d'un gagné ; état et CA vérifiés auprès de la
source publique ; entrée de l'agent par la CLI, fiches à compléter, opposés ; relances ; mise en sommeil et
réglages). Reste hors lots : la sauvegarde de la base sur le NAS.

Relances : règles pures dans `src/services/relances.ts` (calendrier fixe J+3/J+7/J+14/J+21 compté depuis l'entrée
en « Proposition envoyée », une relance par semaine ailleurs ; aucune pour un gagné, un perdu, un opposé ou une
fiche à compléter). La prochaine date et l'étiquette « À relancer » sont **calculées** à la lecture, avec la
date du jour, à partir de `date_etape`, `relances_faites` et `derniere_relance` : rien n'est stocké d'avance.
Au bout de `maxRelances` relances sans réponse, le prospect passe en sommeil ; son rappel tombe
`rappelSommeilMois` après la dernière relance, et « Relancé » le réveille (compteur et point de départ à zéro).
Changer d'étape remet aussi le compteur à zéro. Les réglages (table `reglages`, une ligne JSON) sont relus avant
chaque opération du service : les modifier recalcule toutes les dates d'elles-mêmes.
Schéma de base versionné : migrations numérotées dans `src/data/schema.ts`, avec la table `COLONNES`
(champ ↔ colonne), communes à SQLite et à Turso ; on ajoute une migration et ses colonnes, on ne modifie jamais
une migration livrée.

Source publique des entreprises : API Recherche d'entreprises (`recherche-entreprises.api.gouv.fr`, gratuite,
sans clé), lue par `src/data/entreprise-source.ts` seulement. Les tests ne l'appellent jamais (fetch factice).
Sa réponse porte aussi `opposition_diffusion_commerciale`. Les services reçoivent leurs dépendances (source,
date du jour) de `container.ts` ; la date du jour vient de `src/lib/horloge.ts`, jamais d'un service.
Découpage et avancement : `docs/lots.md` et les issues GitHub au label `lot`.

## Commandes

```bash
pnpm install
pnpm dev      # http://127.0.0.1:3000, sur le PC seulement (-H 127.0.0.1 : pas d'accès depuis le réseau)
pnpm build
pnpm lint     # ESLint 10, flat config (eslint-config-next core-web-vitals + typescript)
pnpm test     # Vitest 5, passage unique (vitest run)
pnpm test:watch
pnpm test _test/data/prospect-repository.test.ts  # un seul fichier
pnpm test -t "un dépôt neuf est vide"             # par nom de test
pnpm --silent db:migrer  # applique le schéma sur Turso, avec les variables de .env.turso (JSON en sortie)
pnpm --silent db:copier  # copie la base SQLite du PC dans une base Turso migrée et vide (une fois)
```

## Accès de l'agent : la CLI `pnpm --silent crm`

L'agent n'utilise pas l'écran : il passe par `src/cli/` (lancée par `tsx`), qui appelle les mêmes services que
l'écran. Elle marche **sans que le serveur tourne**, sur la même base (`PIPELINE_DB_PATH` respectée), et répond en
JSON. Toujours `--silent` : sans lui, pnpm écrit une ligne avant le JSON. Code de sortie 1 si la saisie est
invalide, la fiche introuvable ou la commande inconnue.

```bash
pnpm --silent crm ajouter '{"nom":"…","siren":"…","provenance":"…","dirigeant":"…","telephone":"…","email":"…",
  "site":"…","ville":"…","taille":"…","raison":"…","segment":"…"}'   # nom, siren, provenance obligatoires
pnpm --silent crm ajouter '{"nom":"…","siren":"…","provenance":"…","oppose":true}'  # opposé : nom et SIREN seuls
pnpm --silent crm a-completer                        # les fiches saisies à la main, à compléter
pnpm --silent crm completer <id> '{"nom":"…","siren":"…", …}'  # si le SIREN existe déjà : une seule fiche reste
pnpm --silent crm a-relancer                         # les prospects dont la date de relance est atteinte
pnpm --silent crm relance <id>                       # une relance faite, comme le bouton « Relancé »
pnpm --silent crm lister
pnpm --silent crm aide
```

Le nom `pipeline` est pris par une commande intégrée de pnpm 12 : le script s'appelle `crm`. Le CA ne se
transmet pas : il vient de la source publique, interrogée à chaque ajout avec SIREN.

Tests à part, dans `_test/`, qui reprend l'arborescence de `src/` : `src/services/prospect-service.ts` →
`_test/services/prospect-service.test.ts` ; un fichier par thème garde le nom du module testé :
`_test/services/prospect-service.verification.test.ts`. Les aides de test (fabriques de données fictives) vivent
dans `_test/fixtures/`. Les tests importent le code par l'alias `@/`. Vitest ne lance que
`_test/**/*.test.{ts,tsx}` : un test posé dans `src/` ne tournerait pas. Deux contrôles (doivent ne rien afficher) :
`git ls-files "src/**/*.test.*"` (aucun test dans `src/`), et
`for t in $(git ls-files -co --exclude-standard "_test/**/*.test.*"); do s=$(echo "src/${t#_test/}" | sed -E 's/(\.[a-z0-9-]+)?\.test\.(tsx?)$/.\2/'); [ -f "$s" ] || echo "test orphelin : $t"; done`.
Environnement `node` par défaut. Un test de composant passe en
jsdom avec `// @vitest-environment jsdom` en tête de fichier. Les alias `@/*` sont résolus par l'option native
`resolve.tsconfigPaths` de Vite 8 (pas de plugin `vite-tsconfig-paths`). jsdom 31 exige Node 24.15 ou plus.

## Branches et dépôt

- On travaille **uniquement sur `dev`**. `main` ne reçoit que des fusions depuis `dev`.
- Le dépôt GitHub (`Enodalis/pipeline`) est **public**. Les fichiers de base (`*.db`, `*.sqlite*`, `/data/`)
  sont ignorés exprès : ils contiendront des données personnelles de dirigeants. Ne jamais les versionner,
  ni mettre de vraies données de prospects dans des fixtures ou des tests.
- L'identité git du dépôt est configurée en local avec l'adresse noreply GitHub du compte.

## Stack et pièges

- Next.js 16 (App Router, `src/`, alias `@/*` → `src/*`), React 19, TypeScript strict, Tailwind 4.
- Les API ont changé par rapport aux versions connues : consulter `node_modules/next/dist/docs/` avant d'écrire
  du code Next (voir `AGENTS.md`).
- `next.config.ts` active `cacheComponents` et `partialPrefetching` : la lecture de données dynamiques (la base
  locale) doit suivre les règles de Cache Components (Suspense, `"use cache"`). Vérifier dans la doc embarquée.
- Base : `src/data/base.ts` choisit **Turso** (`@libsql/client`, `src/data/turso-prospect-repository.ts`) si
  `TURSO_DATABASE_URL` est définie (avec `TURSO_AUTH_TOKEN`), sinon **SQLite** sur le PC. Sur Turso, le schéma
  n'est jamais appliqué au démarrage : version dans la table `schema_version`, appliquée par `pnpm --silent
  db:migrer` (lit `.env.turso`) ; une base en retard refuse de servir en citant cette commande. Ensuite,
  `pnpm --silent db:copier` copie la base SQLite (`PIPELINE_DB_PATH`) dans Turso, identifiants compris, en une
  transaction, et refuse une base Turso non vide. Ne jamais mettre les variables Turso dans `.env.local`
  (`pnpm dev` irait sur la production) ni de valeur dans `.env.example` (versionné, dépôt public). Sous Windows,
  le driver libSQL garde un fichier local verrouillé après `close()` jusqu'au ramasse-miettes : les tests
  nettoient par `_test/fixtures/dossier-temporaire.ts`.
- SQLite : driver intégré **`node:sqlite`** (aucune dépendance), fichier `data/pipeline.db`
  (remplaçable par `PIPELINE_DB_PATH`), schéma versionné par `PRAGMA user_version` et appliqué à l'ouverture
  dans `src/data/sqlite-prospect-repository.ts`. Le driver est **synchrone** : une page qui lit la base appelle
  `await connection()` (de `next/server`) avant, dans un composant sous `<Suspense>`, sinon la lecture se fait
  au build et la liste reste figée. Cet appel reste dans la présentation. Après une écriture, la Server Action
  appelle `refresh()` (de `next/cache`).
- Tailwind passe par le loader Turbopack `@tailwindcss/turbopack` déclaré dans `next.config.ts`, pas par PostCSS.
- UI : shadcn (preset `base-nova`, sur **Base UI**, pas Radix ; composants dans `src/components/ui/`, ajout par
  `pnpm dlx shadcn@latest add <nom>`). Thème = design system Enodalis (option 1 de `docs/design-options.html`) dans
  `src/app/globals.css` : jetons shadcn plus `relance`, `won`, `stage-1`…`stage-5` (étapes, du plus clair au plus
  avancé), `stage-off`. Polices dans `layout.tsx` : Space Grotesk (titres), Instrument Sans (texte), IBM Plex Mono
  (`font-mono`, pour SIREN, dates, CA). Un `Select` Base UI affiche la valeur brute si on ne lui passe pas `items`.
- `pnpm-workspace.yaml` bloque les scripts d'installation de `sharp` et `unrs-resolver` (`allowBuilds`). Un
  module natif ajouté plus tard devra y être autorisé.
- Fins de ligne forcées en LF par `.gitattributes`.

## Architecture en 3 couches

| Couche | Dossier | Rôle |
|---|---|---|
| Présentation | `src/app/`, `src/components/` | Routes Next et composants ; appelle les services |
| Service | `src/services/` | Règles métier et orchestration, sans React ni accès à la base |
| Données | `src/data/` | Seul accès à la base ; expose des interfaces de dépôt |

Sens des dépendances : présentation → service → données. Un service reçoit son dépôt en paramètre
(`createProspectService(repo)`) et n'en importe que le type ; `src/services/container.ts` est le seul fichier
qui branche les vrais dépôts (`getProspectService()`). Une règle ESLint `no-restricted-imports`
(`eslint.config.mjs`) interdit à `src/app/**` et `src/components/**` d'importer la couche données. Les règles
détaillées par couche, avec leurs contrôles, sont dans `.claude/rules/`.

## Ce qu'impose INTENT.md

- **Seule la couche données parle à la base.** Changer de base ne doit modifier que cette couche : l'écran, les
  routes et les règles métier passent par elle, jamais par le driver directement.
- **Deux entrées sur les mêmes données** : l'écran web, et un agent qui ajoute, lit et met à jour les prospects
  sans passer par l'écran (y compris lister les prospects à relancer et enregistrer une relance faite). Le moyen
  d'accès de l'agent (API HTTP de Next, qui exige que le serveur tourne, ou accès direct à la couche données
  par CLI/MCP) n'est pas encore tranché.
- **Saisie manuelle par nom ou SIREN** : l'écran crée une fiche « à compléter » (une marque, pas une étape) ;
  l'agent la complète à sa prochaine session. L'app ne lance jamais l'agent et n'appelle aucune IA ; ses seuls
  services hébergés sont Turso et Vercel, et tout passage à une offre payante se décide avant. Dédoublonnage et
  refus des « opposés » à la saisie si SIREN, sinon par l'agent au moment de compléter.
- **Règles métier testées** : calcul des relances, mise en sommeil, traitement des prospects « opposés ». Elles
  doivent rester des fonctions pures, indépendantes de la base et de Next, pour être testables seules.
- Le SIREN est la clé de dédoublonnage et sert à interroger la source publique officielle des entreprises
  (état, CA). Un CA absent est un cas normal, pas une erreur.
- Un seul écran : compteurs par étape en haut, liste triée dessous, fiche dépliée sur place. Un seul compte,
  sans authentification ni gestion de droits.
