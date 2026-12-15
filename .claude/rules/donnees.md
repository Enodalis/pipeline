---
paths:
  - "src/data/**"
  - "_test/data/**"
---

# Couche données

Accès à la base (`src/data/`).

## Règles

- **Seule couche qui parle à la base.** Le driver, la connexion, les requêtes, le chemin du fichier de base
  et les migrations vivent uniquement dans `src/data/`. Changer de base ne doit modifier que ce dossier.
- **Expose des interfaces de dépôt** (`ProspectRepository`) et leurs implémentations : la vraie base, et
  une version en mémoire pour les tests. Les services ne connaissent que l'interface ; seul
  `src/services/container.ts` importe une implémentation.
- **Aucune règle métier** : la couche lit et écrit ce qu'on lui donne. Le calcul des relances, la mise en
  sommeil et le traitement des opposés restent dans les services. Une contrainte d'unicité sur le SIREN en
  base est bienvenue en filet de sécurité, mais la décision métier reste au service.
- **N'importe rien des couches au-dessus** : ni `src/services/`, ni `src/app/`, ni `src/components/`.
- **Aucune donnée réelle** : fixtures et tests n'utilisent que des prospects inventés. Le dépôt est public,
  et les fichiers de base (`*.db`, `*.sqlite*`, `/data/`) ne sont jamais versionnés.

## Comment vérifier

1. `pnpm test` passe, y compris les tests de dépôt.
2. Aucun driver ni ORM importé hors de `src/data/` (doit ne rien renvoyer) :
   `rg -n "from \"(better-sqlite3|node:sqlite|bun:sqlite|sqlite3?|@libsql/client[^\"]*|libsql|drizzle-orm[^\"]*|@prisma/client|kysely|pg|mysql2)\"" src -g "!src/data/**"`
3. Aucun chemin de fichier de base hors de `src/data/` (doit ne rien renvoyer) :
   `rg -n "\.(db|sqlite3?)\b" src -g "!src/data/**"`
4. La couche données n'importe pas les couches au-dessus (doit ne rien renvoyer) :
   `rg -n "from \"@/(services|app|components)" src/data`
5. Aucun fichier de base suivi par git (doit ne rien renvoyer) :
   `git ls-files | grep -E "\.(db|sqlite)"`
