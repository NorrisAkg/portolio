# Portfolio

Le workspace contient la vitrine et le back-office Nuxt dans `frontend/` et l’API NestJS avec Prisma et MySQL 8 dans `backend/`. Le dossier racine `shared/` contient les types et utilitaires communs.

## Démarrage local

Avec Node.js 22.17.1 et pnpm 10.22.0, lancer `pnpm install --frozen-lockfile`. Démarrer chaque service dans son terminal depuis la racine.

| Commande | Adresse | Rôle pendant la migration |
|---|---|---|
| `pnpm dev` | `http://localhost:3000` | Nuxt SSR, vitrine FR/EN, administration |
| `pnpm dev:backend` | `http://127.0.0.1:3001` | NestJS, authentification des comptes PostgreSQL existants |
| `pnpm dev:legacy` | `http://127.0.0.1:3002` | API Nitro historique |

Les valeurs de configuration des deux nouvelles applications sont décrites dans `frontend/.env.example` et `backend/.env.example`. Chaque service utilise son propre environnement. Les origines internes de Nuxt peuvent être définies avec `NUXT_NEST_ORIGIN` et `NUXT_LEGACY_ORIGIN`. Les appels API et les images restent sur l’origine du frontend dans le navigateur.

`GET /api/health`, `/api/auth/*`, `/api/articles`, `/api/projects` et `/api/technologies` sur Nuxt passent par NestJS. `POST /api/contact`, `POST /api/upload` et `/uploads/*` passent également par NestJS. `GET /api/health/ready` sur NestJS vérifie sa connexion à MySQL via `DATABASE_URL`. La migration initiale se trouve dans `backend/prisma/migrations/`. Son application est soumise à validation pour la base choisie.

### Contact et médias

NestJS utilise `SMTP_HOST`, `SMTP_PORT` (587 par défaut, TLS implicite sur 465), `SMTP_USER`, `SMTP_PASS` et `SMTP_FROM`. Le destinataire est défini par `CONTACT_EMAIL` ou, à défaut, `SMTP_TO`. Nuxt confirme l’envoi après acceptation par le serveur SMTP.

Le stockage par défaut est le dossier existant `public/uploads/` à la racine du dépôt. En déploiement séparé, monter ce même répertoire sur un volume persistant accessible en lecture et écriture par NestJS et définir `UPLOAD_DIR` avec son chemin absolu. Les URL publiques restent sous `/uploads/`. Les administrateurs peuvent ajouter des images JPEG, PNG, WebP et GIF jusqu’à 10 Mio.

### Articles et projets pendant la transition

Avec `pnpm dev:backend`, NestJS lit et modifie directement les articles et traductions dans le PostgreSQL historique. En déploiement séparé, définir `ARTICLES_LEGACY_DATABASE_URL` avec les droits de lecture et d’écriture nécessaires. Après reprise des contenus dans MySQL, désactiver la source PostgreSQL et utiliser `DATABASE_URL` pour MySQL. Les projets et technologies utilisent la même stratégie avec `PROJECTS_LEGACY_DATABASE_URL` ou le mode local `PROJECT_SOURCE=legacy-postgres`. Les listes de projets `DRAFT` et `ALL`, les détails des brouillons et les mutations exigent une session admin.

### Sessions admin pendant la transition

`pnpm dev:backend` reprend la configuration locale de Nitro pour vérifier les comptes PostgreSQL déjà en place. En déploiement séparé, renseigner `AUTH_LEGACY_DATABASE_URL` dans NestJS avec un accès PostgreSQL en lecture à `public.users`. Sans cette variable ni mode de transition, NestJS lit les comptes Prisma dans MySQL. Retirer le réglage PostgreSQL après la reprise et sa vérification.

Configurer la même valeur explicite de `JWT_SECRET` pour NestJS et Nitro afin que le cookie émis par NestJS soit reconnu sur les routes Nitro. Si la clé est absente de la configuration NestJS, la connexion échoue avec HTTP 503. Définir `NODE_ENV=production` pour que NestJS émette des cookies `Secure` en déploiement HTTPS.

## Vérification

- `pnpm build` construit Nuxt et NestJS. `pnpm build:legacy` construit l’API transitoire.
- `pnpm lint`, `pnpm typecheck` et `pnpm test` vérifient le socle.
- `pnpm --filter @portfolio/frontend test:integration` vérifie la connexion, la déconnexion et le SSR des deux locales avec NestJS, puis le formulaire avec un SMTP simulé et les images avec un stockage temporaire.
- `pnpm --filter @portfolio/backend test:auth:postgres` teste la connexion sur un PostgreSQL jetable via `PORTFOLIO_TEST_AUTH_DATABASE_URL`. Le test requiert une base locale `portfolio_test_…`, la table `public.users` et le rôle `portfolio_auth_reader` autorisé à la lire.
- `pnpm --filter @portfolio/backend test:mysql` vérifie le schéma et la persistance sur une instance de test MySQL déjà initialisée. Configurer `PORTFOLIO_TEST_DATABASE_URL` vers une base locale distincte nommée `portfolio_test_…`. Les fixtures sont écrites dans une transaction annulée en fin de test.

## Reprise des données

La bascule doit reprendre les comptes et leurs empreintes de mot de passe, les articles et projets dans les deux langues, les taxonomies et relations, et les fichiers existants avec leurs chemins. Avant une répétition de reprise, exporter une copie autorisée, comparer les longueurs des champs à celles du schéma MySQL et vérifier les contraintes d’unicité. Contrôler les volumes, UUID, relations et références médias après import, puis tester la connexion et les parcours de lecture avec les copies. La base PostgreSQL et le stockage d’origine servent de référence jusqu’à validation de ces contrôles.

### Répétition PostgreSQL → MySQL 8 (MIG-07)

Depuis la racine, construire les clients avec `pnpm --filter @portfolio/backend build`. Fournir au processus `PORTFOLIO_COPY_PG_URL` via l’environnement, avec une connexion PostgreSQL locale autorisée et l’accès en lecture au schéma `public`. Pour un export, utiliser l’URL de sa restauration locale. `PORTFOLIO_COPY_UPLOAD_DIR` permet de sélectionner les fichiers associés à cette copie. Sa valeur par défaut est `public/uploads/`.

Exécuter `bash backend/scripts/rehearse-mysql.sh` avec les binaires `mysqld` et `mysql` de MySQL 8. Le script crée une instance privée sous `/tmp`, accessible par socket Unix, puis y applique le schéma initial du dépôt. La source est lue dans une seule transaction PostgreSQL en lecture seule, en isolation `REPEATABLE READ`.

Le tableau compare les volumes, les identifiants et toutes les valeurs relues depuis MySQL pour les sept modèles Prisma et les deux tables de liaison. Cela inclut les empreintes de mot de passe, les traductions, les clés étrangères et les chaînes contenant les URL. Le bilan détaille les traductions FR/EN, compare les fichiers copiés par SHA-256 et compte les couvertures `/uploads/` introuvables. Une différence fait échouer la commande. Les sorties contiennent uniquement des agrégats. La transaction MySQL est annulée et les copies temporaires sont supprimées à la fin.

**Résultat du 3 décembre 2026.** Sur un instantané en lecture seule du portfolio local, MySQL 8 a restitué 66 lignes identiques dans neuf tables. Les 42 identifiants et les 24 couples de clés de liaison correspondent à PostgreSQL.

| Données | PostgreSQL | MySQL |
|---|---:|---:|
| Comptes (empreinte du mot de passe incluse) | 1 | 1 |
| Articles | 2 | 2 |
| Traductions d’articles (2 FR, 2 EN) | 4 | 4 |
| Projets | 7 | 7 |
| Traductions de projets (7 FR, 7 EN) | 14 | 14 |
| Tags | 2 | 2 |
| Technologies | 12 | 12 |
| Relations article–tag | 2 | 2 |
| Relations projet–technologie | 22 | 22 |

Les neuf références de couverture sont identiques. Une référence utilise `/uploads/` et son fichier a la même empreinte SHA-256 sur la copie. La cible temporaire a été supprimée après relecture. La décision de bascule relève de MIG-08.
