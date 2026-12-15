---
paths:
  - "src/services/**"
  - "_test/services/**"
---

# Couche service

Règles métier et orchestration (`src/services/`).

## Règles

- **Porte les règles métier** : calcul des dates de relance (J+3, J+7, J+14, J+21 après une proposition,
  une par semaine ailleurs), mise en sommeil après 4 relances avec rappel à 3 mois, remise à zéro du
  compteur au changement d'étape, traitement des « opposés », dédoublonnage par SIREN, marque « à compléter ».
  Aucune de ces règles ne vit dans la présentation ni dans la couche données.
- **Fonctions pures autant que possible** : ni React, ni Next, ni driver de base. La date du jour et les
  réglages de relance sont passés en paramètres, jamais lus avec `new Date()` ou `Date.now()` dans la règle :
  c'est ce qui rend les relances testables.
- **Le dépôt est injecté** : un service reçoit son dépôt en paramètre (`createProspectService(repo)`) et
  n'importe de `src/data/` que des types (`import type`).
- **Un seul point de branchement : `src/services/container.ts`.** C'est le seul fichier de service autorisé
  à importer une implémentation de dépôt. Il crée les vrais dépôts, les passe aux services et exporte les
  services prêts à l'emploi pour la présentation et pour l'agent. Il ne contient aucune règle métier.
- **Tests écrits avant le code.** Pour chaque règle, on écrit d'abord le test, dans `_test/services/`
  (`src/services/xxx.ts` → `_test/services/xxx.test.ts`), on le lance et on le voit échouer pour la bonne raison (fonction absente ou
  résultat faux, pas une erreur d'import), puis on écrit le code qui le fait passer. Un critère
  d'acceptation de `docs/INTENT.md` qui touche une règle donne au moins un test. Les tests utilisent un dépôt en
  mémoire, jamais la vraie base.

## Comment vérifier

1. `pnpm test` passe.
2. Chaque module de service, sauf `container.ts`, a son test (doit ne rien afficher) :
   `for f in src/services/*.ts; do case $f in */container.ts) ;; *) t="_test/services/$(basename "${f%.ts}").test.ts"; [ -f "$t" ] || echo "sans test : $f";; esac; done`
3. Pas de React, de Next ni d'implémentation de données dans le code de service, hors `container.ts`
   (doit ne rien renvoyer) :
   `rg -n -P "from \"(react|next)|^import (?!type ).*\"@/data" src/services -g "!container.ts"`
4. Pas d'horloge lue dans les règles (doit ne rien renvoyer) :
   `rg -n "new Date\(\)|Date\.now\(\)" src/services`
5. Test d'abord : le compte rendu de la tâche montre la sortie rouge du nouveau test avant
   l'implémentation, puis la sortie verte.
