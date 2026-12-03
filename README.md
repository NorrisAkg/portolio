# Portfolio

Le workspace contient la vitrine et le back-office Nuxt dans `frontend/` et l’API NestJS avec Prisma et MySQL 8 dans `backend/`. Le dossier racine `shared/` contient les types et utilitaires communs.

## Démarrage local

Avec Node.js 22.17.1 et pnpm 10.22.0, lancer `pnpm install --frozen-lockfile`. Démarrer chaque service dans son terminal depuis la racine.

| Commande | Adresse | Rôle pendant la migration |
|---|---|---|
| `pnpm dev` | `http://localhost:3000` | Nuxt SSR, vitrine FR/EN, administration |
| `pnpm dev:backend` | `http://127.0.0.1:3001` | NestJS, authentification des comptes PostgreSQL existants |
| `pnpm dev:legacy` | `http://127.0.0.1:3002` | API Nitro, PostgreSQL et fichiers existants dans `public/uploads/` |

Les valeurs de configuration des deux nouvelles applications sont décrites dans `frontend/.env.example` et `backend/.env.example`. Chaque service utilise son propre environnement. Les origines internes de Nuxt peuvent être définies avec `NUXT_NEST_ORIGIN` et `NUXT_LEGACY_ORIGIN`. Les appels API et les images restent sur l’origine du frontend dans le navigateur.

`GET /api/health`, `/api/auth/*`, `/api/articles`, `/api/projects` et `/api/technologies` sur Nuxt passent par NestJS. Les autres routes métier et `/uploads/*` passent encore par Nitro. `GET /api/health/ready` sur NestJS vérifie sa connexion à MySQL via `DATABASE_URL`. La migration initiale se trouve dans `backend/prisma/migrations/`. Son application est soumise à validation pour la base choisie.

### Articles et projets pendant la transition

Avec `pnpm dev:backend`, NestJS lit et modifie directement les articles et traductions dans le PostgreSQL historique. En déploiement séparé, définir `ARTICLES_LEGACY_DATABASE_URL` avec les droits de lecture et d’écriture nécessaires. Après reprise des contenus dans MySQL, désactiver la source PostgreSQL et utiliser `DATABASE_URL` pour MySQL. Les projets et technologies utilisent la même stratégie avec `PROJECTS_LEGACY_DATABASE_URL` ou le mode local `PROJECT_SOURCE=legacy-postgres`. Les listes de projets `DRAFT` et `ALL`, les détails des brouillons et les mutations exigent une session admin.

### Sessions admin pendant la transition

`pnpm dev:backend` reprend la configuration locale de Nitro pour vérifier les comptes PostgreSQL déjà en place. En déploiement séparé, renseigner `AUTH_LEGACY_DATABASE_URL` dans NestJS avec un accès PostgreSQL en lecture à `public.users`. Sans cette variable ni mode de transition, NestJS lit les comptes Prisma dans MySQL. Retirer le réglage PostgreSQL après la reprise et sa vérification.

Configurer la même valeur explicite de `JWT_SECRET` pour NestJS et Nitro afin que le cookie émis par NestJS soit reconnu sur les routes Nitro. Si la clé est absente de la configuration NestJS, la connexion échoue avec HTTP 503. Définir `NODE_ENV=production` pour que NestJS émette des cookies `Secure` en déploiement HTTPS.

## Vérification

- `pnpm build` construit Nuxt et NestJS. `pnpm build:legacy` construit l’API transitoire.
- `pnpm lint`, `pnpm typecheck` et `pnpm test` vérifient le socle.
- `pnpm --filter @portfolio/frontend test:integration` vérifie la connexion, la déconnexion et le SSR des deux locales avec le vrai NestJS et une doublure de l’API Nitro.
- `pnpm --filter @portfolio/backend test:auth:postgres` teste la connexion sur un PostgreSQL jetable via `PORTFOLIO_TEST_AUTH_DATABASE_URL`. Le test requiert une base locale `portfolio_test_…`, la table `public.users` et le rôle `portfolio_auth_reader` autorisé à la lire.
- `pnpm --filter @portfolio/backend test:mysql` vérifie le schéma et la persistance sur une instance de test MySQL déjà initialisée. Configurer `PORTFOLIO_TEST_DATABASE_URL` vers une base locale distincte nommée `portfolio_test_…`. Les fixtures sont écrites dans une transaction annulée en fin de test.

## Reprise des données

La bascule doit reprendre les comptes et leurs empreintes de mot de passe, les articles et projets dans les deux langues, les taxonomies et relations, et les fichiers existants avec leurs chemins. Avant une répétition de reprise, exporter une copie autorisée, comparer les longueurs des champs à celles du schéma MySQL et vérifier les contraintes d’unicité. Contrôler les volumes, UUID, relations et références médias après import, puis tester la connexion et les parcours de lecture avec les copies. La base PostgreSQL et le stockage d’origine servent de référence jusqu’à validation de ces contrôles.
