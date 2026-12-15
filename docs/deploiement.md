# Déploiement sur Vercel · checklist

L'application en ligne n'a pas d'authentification : c'est une décision de `docs/INTENT.md`. Sans les réglages
ci-dessous, quiconque trouve l'URL lit et modifie toute la base, qui contient des données personnelles de
dirigeants (issues #23 et #24). Ces réglages se font dans les tableaux de bord de Vercel et de Turso, pas dans le
code. Les cocher **avant** le premier déploiement qui reçoit les variables Turso.

## Base Turso

- [ ] Schéma appliqué : `pnpm --silent db:migrer` répond `"versionApres"` égal à la dernière migration.
- [ ] Un **jeton dédié à Vercel**, limité à cette seule base, distinct de celui de `.env.turso` : il se révoque
      seul si Vercel est compromis, sans couper les scripts locaux.
- [ ] Un plafond de dépense ou une alerte d'usage côté Turso, si l'offre le permet : un afflux d'écritures ne
      doit pas faire passer à une offre payante sans décision (INTENT.md, Contraintes).

## Projet Vercel

- [ ] `TURSO_DATABASE_URL` et `TURSO_AUTH_TOKEN` (le jeton dédié) définies pour l'environnement **Production
      seulement**, pas pour Preview ni Development : sinon chaque push sur `dev` publie une URL de plus qui ouvre
      la base de production.
- [ ] **Deployment Protection** activée. Vérifier ce que couvre l'offre choisie : si la protection du domaine de
      production exige une offre payante, la décision de dépense revient au propriétaire avant le déploiement.
      Une protection écrite dans l'application (Basic Auth dans `proxy.ts`, écran de connexion) reviendrait sur la
      décision d'INTENT.md : à trancher d'abord dans INTENT.md.
- [ ] Un plafond de dépense ou une alerte d'usage côté Vercel, si l'offre le permet.
- [ ] Aucune variable `NEXT_PUBLIC_*` liée à la base : le jeton ne doit jamais partir vers le navigateur.

## Après le déploiement

- [ ] Ouvrir l'URL de production dans une fenêtre privée, sans session Vercel : la protection doit s'afficher
      avant toute fiche.
- [ ] Vérifier qu'un déploiement Preview n'affiche aucune fiche (variables absentes : la page doit échouer ou
      rester vide, pas montrer la production).
- [ ] Sauvegarde sur le NAS : prévoir l'export de la base Turso (critère « Les données sont sauvegardées sur le
      NAS »).

## Déjà en place dans le dépôt

- Alertes Dependabot, secret scanning et protection des pushs activés sur le dépôt GitHub (#25).
- Nom d'entreprise limité à 200 caractères à la saisie (#24) ; identifiant invalide refusé par le service avant
  la base (#26) ; filtre des colonnes par `Object.hasOwn` (#27).
