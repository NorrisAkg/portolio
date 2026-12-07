# Portfolio

Le workspace contient la vitrine et le back-office Nuxt dans `frontend/` et l’API NestJS avec Prisma et MySQL 8 dans `backend/`. Le dossier racine `shared/` contient les types et utilitaires communs.

## Démarrage local

Avec Node.js 22.17.1, pnpm 10.22.0 et MySQL 8, lancer `pnpm install --frozen-lockfile`. Configurer `DATABASE_URL` et `JWT_SECRET` dans `backend/.env`. Les exemples se trouvent dans `backend/.env.example` et `frontend/.env.example`. Pour une base neuve, préparer le schéma MySQL avant de démarrer l’API.

| Commande | Adresse | Service |
|---|---|---|
| `pnpm dev:backend` | `http://127.0.0.1:3001` | NestJS, Prisma et MySQL |
| `pnpm dev` | `http://localhost:3000` | Nuxt SSR, vitrine FR/EN et administration |

Nuxt transmet `/api/*` et `/uploads/*` à NestJS en utilisant `NUXT_NEST_ORIGIN`. Les comptes, articles, projets et taxonomies utilisent MySQL. `GET /api/health/ready` vérifie la connexion à la base. En HTTPS, configurer `NODE_ENV=production` sur NestJS pour les cookies `Secure`.

### Contact et médias

NestJS utilise `SMTP_HOST`, `SMTP_PORT` (587 par défaut, TLS implicite sur 465), `SMTP_USER`, `SMTP_PASS` et `SMTP_FROM`. Le destinataire est défini par `CONTACT_EMAIL` ou, à défaut, `SMTP_TO`. Nuxt confirme l’envoi après acceptation par le serveur SMTP.

Le stockage par défaut est le dossier existant `public/uploads/` à la racine du dépôt. En déploiement séparé, monter ce même répertoire sur un volume persistant accessible en lecture et écriture par NestJS et définir `UPLOAD_DIR` avec son chemin absolu. Les URL publiques restent sous `/uploads/`. Les administrateurs peuvent ajouter des images JPEG, PNG, WebP et GIF jusqu’à 10 Mio.

## Vérification

- `pnpm build`, `pnpm lint`, `pnpm typecheck` et `pnpm test` vérifient les deux applications.
- Après compilation, `pnpm --filter @portfolio/frontend test:integration` vérifie Nuxt avec NestJS, les sessions, le SSR FR/EN, le formulaire via un SMTP simulé et les médias.
- `pnpm --filter @portfolio/backend test:mysql` couvre la persistance avec une instance de test déjà initialisée. Fournir `PORTFOLIO_TEST_DATABASE_URL` vers une base locale distincte nommée `portfolio_test_…`.

## Reprise et bascule

### Répétition PostgreSQL → MySQL 8 (MIG-07)

Depuis la racine, construire le client MySQL avec `pnpm --filter @portfolio/backend build` puis le client de reprise PostgreSQL avec `pnpm --filter @portfolio/backend db:generate:source`. Fournir au processus `PORTFOLIO_COPY_PG_URL` via l’environnement, avec une connexion PostgreSQL locale autorisée et l’accès en lecture au schéma `public`. Pour un export, utiliser l’URL de sa restauration locale. `PORTFOLIO_COPY_UPLOAD_DIR` permet de sélectionner les fichiers associés à cette copie. Sa valeur par défaut est `public/uploads/`.

Exécuter `bash backend/scripts/rehearse-mysql.sh` avec les binaires `mysqld` et `mysql` de MySQL 8. Le script crée une instance privée sous `/tmp`, accessible par socket Unix, puis y applique le schéma initial du dépôt. La source est lue dans une seule transaction PostgreSQL en lecture seule, en isolation `REPEATABLE READ`.

En mode répétition, le tableau compare les volumes, les identifiants et toutes les valeurs relues depuis MySQL pour les sept modèles Prisma et les deux tables de liaison. Cela inclut les empreintes de mot de passe, les traductions, les clés étrangères et les chaînes contenant les URL. Le bilan détaille les traductions FR/EN, compare les fichiers copiés par SHA-256 et compte les couvertures `/uploads/` introuvables. Une différence fait échouer la commande. Les sorties contiennent uniquement des agrégats. La transaction MySQL est annulée et les copies temporaires sont supprimées à la fin.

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

Les neuf références de couverture sont identiques. Une référence utilise `/uploads/` et son fichier a la même empreinte SHA-256 sur la copie. La cible temporaire a été supprimée après relecture.

### Bascule et retour arrière (MIG-08)

La bascule locale du 5 décembre 2026 a importé les 66 lignes dans MySQL sur `127.0.0.1:33308`. Le conteneur Docker `portfolio-mysql` exécute MySQL 8.0.46 avec le volume nommé `portfolio-mysql-data` monté sur `/var/lib/mysql`. Docker redémarre le conteneur au lancement du démon, sauf après un arrêt manuel. Pour le démarrer manuellement, utiliser `docker start portfolio-mysql`. Pour vérifier le chemin des données, utiliser `docker volume inspect portfolio-mysql-data`.

Les applications utilisent le fichier local `backend/.env`. Une sauvegarde SQL privée reste disponible sous `.data/mysql-persistence-backup.*/`, ignoré par Git. Pour la restaurer, créer une base MySQL vide, charger la sauvegarde avec un compte autorisé à créer les tables, puis renseigner `DATABASE_URL`.


1. Mettre les écritures éditoriales et les uploads en pause. Sauvegarder PostgreSQL, MySQL s’il existe déjà, et le volume `public/uploads/`. Conserver les réglages d’origine et l’artefact de la version précédente `3f1e063`.
2. Préparer le schéma dans une base MySQL vide et distincte. Avec `PORTFOLIO_COPY_PG_URL` et `PORTFOLIO_IMPORT_MYSQL_URL` fournis au processus, exécuter `node backend/scripts/rehearse-copy.mjs`. Ce mode valide les comparaisons avant de confirmer la transaction MySQL. Monter le volume vérifié à `UPLOAD_DIR` et conserver les mêmes URL publiques.
3. Démarrer NestJS avec la nouvelle `DATABASE_URL` et le `JWT_SECRET` précédent. Démarrer Nuxt avec `NUXT_NEST_ORIGIN` pointant vers NestJS. Vérifier la disponibilité, la session admin, les pages FR/EN et une image historique par son URL. Rouvrir les écritures après ces vérifications.

Pour revenir à `3f1e063`, fermer d’abord les écritures et sauvegarder MySQL ainsi que les fichiers ajoutés depuis la bascule. Si des écritures ont eu lieu, appliquer leurs ajouts, modifications et suppressions à une copie de PostgreSQL avant de remettre l’ancienne application en service. Comparer les UUID, relations et références de médias sur cette copie avant de la promouvoir. Conserver le même volume d’uploads et le même secret JWT.

Redémarrer avec l’artefact précédent et ses réglages PostgreSQL. Avec les commandes de développement de cette version, lancer `pnpm dev:legacy` sur 3002, `pnpm dev:backend` sur 3001, puis `pnpm dev`. Régler `NUXT_LEGACY_ORIGIN` sur le service historique et `NUXT_NEST_ORIGIN` sur le NestJS précédent. Vérifier la session admin, les listes FR/EN et l’accès au média avant de rouvrir les écritures. Conserver la sauvegarde MySQL pour toute réconciliation ultérieure.
