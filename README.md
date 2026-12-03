# Portfolio

Le workspace contient la vitrine et le back-office Nuxt dans `frontend/` et l’API NestJS avec Prisma et MySQL 8 dans `backend/`. Le dossier racine `shared/` contient les types et utilitaires communs.

## Démarrage local

Avec Node.js 22.17.1 et pnpm 10.22.0, lancer `pnpm install --frozen-lockfile`. Démarrer chaque service dans son terminal depuis la racine.

| Commande | Adresse | Rôle pendant la migration |
|---|---|---|
| `pnpm dev` | `http://localhost:3000` | Nuxt SSR, vitrine FR/EN, administration |
| `pnpm dev:backend` | `http://127.0.0.1:3001` | NestJS et client Prisma MySQL |
| `pnpm dev:legacy` | `http://127.0.0.1:3002` | API Nitro, PostgreSQL et fichiers existants dans `public/uploads/` |

Les valeurs de configuration des deux nouvelles applications sont décrites dans `frontend/.env.example` et `backend/.env.example`. Chaque service utilise son propre environnement. Les origines internes de Nuxt peuvent être définies avec `NUXT_NEST_ORIGIN` et `NUXT_LEGACY_ORIGIN`. Les appels API et les images restent sur l’origine du frontend dans le navigateur.

`GET /api/health` sur Nuxt passe par NestJS. Les routes métier et `/uploads/*` passent encore par Nitro. `GET /api/health/ready` sur NestJS vérifie sa connexion à MySQL via `DATABASE_URL`. La migration initiale se trouve dans `backend/prisma/migrations/`. Son application est soumise à validation pour la base choisie.

## Vérification

- `pnpm build` construit Nuxt et NestJS. `pnpm build:legacy` construit l’API transitoire.
- `pnpm lint`, `pnpm typecheck` et `pnpm test` vérifient le socle.
- `pnpm --filter @portfolio/frontend test:integration` vérifie les deux bundles après le build. Le test lance NestJS et simule l’API Nitro sur des ports locaux éphémères.
- `pnpm --filter @portfolio/backend test:mysql` vérifie le schéma et la persistance sur une instance de test MySQL déjà initialisée. Configurer `PORTFOLIO_TEST_DATABASE_URL` vers une base locale distincte nommée `portfolio_test_…`. Les fixtures sont écrites dans une transaction annulée en fin de test.

## Reprise des données

La bascule doit reprendre les comptes et leurs empreintes de mot de passe, les articles et projets dans les deux langues, les taxonomies et relations, et les fichiers existants avec leurs chemins. Avant une répétition de reprise, exporter une copie autorisée, comparer les longueurs des champs à celles du schéma MySQL et vérifier les contraintes d’unicité. Contrôler les volumes, UUID, relations et références médias après import, puis tester la connexion et les parcours de lecture avec les copies. La base PostgreSQL et le stockage d’origine servent de référence jusqu’à validation de ces contrôles.
