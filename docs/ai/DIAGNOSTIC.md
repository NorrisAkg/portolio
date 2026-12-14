# Diagnostic de base du portfolio

Relevé du 3 décembre 2026 sur `main` à `d5c0a82`. Les modifications locales présentes au départ portaient sur les instructions et la documentation. Node `22.17.1`, pnpm `10.22.0`, Nuxt installé `4.4.8`.

## Vérifications

| Vérification | Résultat | Preuve |
|---|---|---|
| Installation | Réussie, sortie 0 | `pnpm install --frozen-lockfile --offline --ignore-scripts`, à partir du cache local. Le build a lancé la préparation Nuxt sans charger le fichier de configuration local. Deux lockfiles suivis. |
| Build | Échec, sortie 1 | `pnpm build --dotenv /dev/null`. Vite compile le client et le serveur. Nitro/Rollup ne résout pas `../shared/utils/slugify.ts` dans le bundle généré. Les quatre pages admin concernées importent cet utilitaire par chemin relatif. Le build a aussi signalé des erreurs DNS des fournisseurs de polices. |
| Typage | Réussi, sortie 0 | `pnpm typecheck --dotenv /dev/null`, 0 erreur. |
| Lint | Réussi, sortie 0 | `pnpm lint`, 0 erreur et 9 avertissements `@typescript-eslint/no-explicit-any`. |
| Tests | Échec de lancement, sortie 1 | `pnpm run test` renvoie `ERR_PNPM_NO_SCRIPT`. Les trois sous-dossiers de `tests/` contiennent chacun un `.gitkeep`. 0 test exécutable, taux de réussite et couverture non mesurables. |
| Dépendances | Signalements, sortie 1 | `pnpm audit --json` sur le lockfile pnpm. 157 signalements sur 1 245 dépendances selon les compteurs du rapport. 6 critiques, 76 hauts, 57 modérés, 18 bas. Alertes directes hautes sur `nuxt`, `nodemailer` et `zod`. L’applicabilité de chaque avis au portfolio reste à qualifier. |

Le premier incrément `S1-01` vise le build Nitro et le premier test automatisé. Le relevé est statique hors commandes ci-dessus. Il ne mesure pas l’état d’un déploiement. Aucun workflow CI ou fichier Docker suivi n’a été trouvé.

## Dette et risques

| Gravité | Constat | Références |
|---|---|---|
| Critique | Build Nitro bloqué par la résolution d’un import partagé. | `app/pages/admin/articles/create.vue:2`, `app/pages/admin/articles/[slug].vue:3`, `app/pages/admin/projects/create.vue:2`, `app/pages/admin/projects/[id].vue:2` |
| Critique | La page publique de connexion contient des identifiants de démonstration. Le seed contient des valeurs de repli et la configuration JWT utilise un secret de repli codé en dur. | `app/pages/admin/login.vue:110`, `prisma/seed.ts:8-9`, `server/utils/auth.ts:4`, `server/api/auth/login.post.ts:11`, `server/api/auth/me.get.ts:3`, `server/api/upload.post.ts:7` |
| Critique | Les routes de lecture de projets n’appliquent pas la vérification admin aux brouillons, contrairement aux routes d’articles. | `server/api/projects/index.get.ts:8-21`, `server/api/projects/[id].get.ts:10-17`, `server/api/articles/index.get.ts:16-22`, `server/api/articles/[id].get.ts:17-22` |
| Haute | L’upload accepte les SVG, utilise le MIME fourni et reprend l’extension d’origine avant écriture dans le répertoire public. Le chemin retourné est relatif alors que les routes de création et d’édition d’article exigent une URL. | `server/api/upload.post.ts:13,59-65,84-98`, `server/api/articles/index.post.ts:7`, `server/api/articles/[id].patch.ts:11` |
| Haute | Le contact annonce un envoi même si l’API renvoie `sent: false`. Côté serveur, le mail HTML incorpore les champs de saisie, des coordonnées sont journalisées et le message d’erreur SMTP peut parvenir au client. Le nom de variable du destinataire diffère de l’exemple. | `app/components/ContactSection.vue:14-27`, `server/api/contact.post.ts:18-21,35-58`, `.env.example:19` |
| Haute | La connexion et le contact ne plafonnent pas certains champs et les handlers n’appliquent pas de limitation de débit. Une éventuelle protection proxy reste à vérifier. | `server/api/auth/login.post.ts:8-13`, `server/api/contact.post.ts:4-13` |
| Haute | La page de lecture utilise `MDC` sans module déclaré. Le point d’entrée ne monte pas `UApp` alors que le contact appelle `useToast`. Les effets sur le rendu et les toasts n’ont pas été vérifiés en navigateur. | `app/pages/blog/[slug].vue:202`, `package.json:13-39`, `nuxt.config.ts:29-38`, `app/app.vue:1-6`, `app/components/ContactSection.vue:25-27` |
| Haute | Les listes d’articles admin chargent la première page, avec limite de 10 par statut et sans contrôle de pagination. Les actions groupées exécutent leurs mutations sans transaction englobante. | `app/pages/admin/index.vue:15-16`, `app/composables/useArticles.ts:102-110`, `server/api/articles/batch.post.ts:22-35`, `server/api/projects/batch.post.ts:22-35` |
| Moyenne | La recherche par slug omet la locale. L’unicité SQL porte sur le couple locale et slug, donc la résolution peut être ambiguë entre deux contenus (hypothèse). Aucun historique de migrations Prisma suivi. | `server/modules/articles/infrastructure/prisma-article.repository.ts:19-26`, `server/modules/projects/infrastructure/prisma-project.repository.ts:20-27`, `prisma/schema.prisma:47-48,85-86` |
| Moyenne | Les cartes Projets n’ont pas de route de détail et les pages admin de création et d’édition répètent les formulaires bilingues. | `app/components/projects/ProjectCard.vue:42-44`, `app/pages/projects/index.vue:39-49`, `app/pages/admin/projects/create.vue:29-59`, `app/pages/admin/projects/[id].vue:30-70` |
| Moyenne | Les libellés des cartes Projet et les toasts Contact restent codés dans une seule langue. `AdminUser.createdAt` est déclaré dans le type partagé sans figurer dans les réponses d’authentification. | `app/composables/useProjects.ts:39-41`, `app/components/ContactSection.vue:25-27`, `shared/types/user.ts:1-5`, `server/api/auth/login.post.ts:51-59`, `server/api/auth/me.get.ts:13-18` |
| Basse | Deux lockfiles rendent le choix du graphe de dépendances implicite. L’ancienne fixture statique d’articles est sans consommateur trouvé dans le code applicatif. | `pnpm-lock.yaml:1`, `package-lock.json:1`, `app/utils/articles.ts:1` |

L’index Git et les chemins historiques des refs locales ne montrent que `.env.example` parmi les fichiers d’environnement. Les valeurs des identifiants et du secret de repli observés sont omises. Les anomalies backend sont consignées dans `docs/api-feedback.md`.

## Architecture annoncée et code observé

| Référence documentaire | Implémentation observée |
|---|---|
| Clean Architecture dans `.claude/rules/architecture.md` | Les modules Articles et Projets suivent le découpage. Auth, technologies, upload et contact dépendent directement de leurs services dans les handlers. |
| Cloudinary et `NuxtImg` dans `.claude/rules/frontend-conventions.md:96-101` | Upload local dans `public/uploads/` et images rendues par les composants Vue. |
| Primitives UI dans `.claude/rules/frontend-conventions.md:53-67` | Plusieurs écrans admin emploient des formulaires natifs et une modale custom. |
| Auth côté UI dans `AGENTS.md` | Le middleware garde les pages admin. Les routes de consultation Projet présentent le défaut de contrôle d’accès décrit ci-dessus. |

## Concentration des changements

Sur les refs locales, `app/pages/index.vue` arrive en tête avec 8 modifications, suivi de `docs/api-feedback.md` (7), puis `prisma/seed.ts`, `package.json`, `app/pages/blog/index.vue` et `app/pages/blog/[slug].vue` (6 chacun). Les plus gros fichiers de `app/`, `server/` et `shared/` sont `app/pages/admin/index.vue` (733 lignes), `app/pages/admin/projects/[id].vue` (506), `app/utils/articles.ts` (465), `app/pages/admin/projects/create.vue` (452) et `app/pages/blog/[slug].vue` (345). Ils ne sont couverts par aucune suite du dépôt.
