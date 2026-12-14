# Suivi des anomalies de l’API et du backend

Toutes les anomalies identifiées lors de la phase d'intégration ont été corrigées avec succès. Le backend compile proprement, le linting est au vert et tous les modules requis sont fonctionnels.

---

## 1. [RÉSOLU] Imports relatifs incorrects dans les routes imbriquées
* **Correction** : Les chemins d'importation dans [publish.post.ts](file:///home/norris/my-projects/portfolio/server/api/articles/[id]/publish.post.ts) ont été corrigés pour remonter le bon niveau de répertoires (`../../../../`).

## 2. [RÉSOLU] Erreurs TS1484 dues à `verbatimModuleSyntax`
* **Correction** : Tous les imports de types ou d'interfaces dans les fichiers d'application et de domaine ont été convertis en `import type`.

## 3. [RÉSOLU] Absence des types générés de Prisma Client
* **Correction** : Exécution de `npx prisma generate` après les modifications du schéma de données.

## 4. [RÉSOLU] Erreurs de formatage (ESLint) dans le dossier `server/`
* **Correction** : Remplacement des imports standards de types par des `import type` et nettoyage des variables inutilisées. La commande `pnpm lint` s'exécute maintenant avec **0 erreur**.

## 5. [RÉSOLU] Connexion à la base de données PostgreSQL locale
* **Correction** : Configuration du fichier `.env` sur le port PostgreSQL local fonctionnel (`5435`) et synchronisation du schéma via `npx prisma db push`.

## 6. [RÉSOLU] Conflit de paramètres de routage dans `[slug].get.ts`
* **Correction** : Adaptation du schéma Zod dans [server/api/articles/[slug].get.ts](file:///home/norris/my-projects/portfolio/server/api/articles/%5Bslug%5D.get.ts) pour valider `params.id` à la place de `params.slug` en accord avec le comportement de routage dynamique de Nitro.

## 7. [RÉSOLU] Absence des endpoints API pour les Projets (`/api/projects`)
* **Correction** : Création complète du module `projects` (`server/modules/projects/`) avec ses cas d'usage, sa table Prisma multilingue, son dépôt d'infrastructure, sa configuration d'injection de dépendances et ses routes d'API correspondantes. Les données par défaut ont été enregistrées en base via le script [prisma/seed.ts](file:///home/norris/my-projects/portfolio/prisma/seed.ts).

## 8. [RÉSOLU] Absence de l'endpoint pour le formulaire de contact (`POST /api/contact`)
* **Correction** : Création de [server/api/contact.post.ts](file:///home/norris/my-projects/portfolio/server/api/contact.post.ts) avec `nodemailer` et câblage complet du formulaire de contact dans le frontend.

## Constats ouverts — reconnaissance du 3 décembre 2026

| Priorité | Référence | Constat |
|---|---|---|
| Critique | `server/api/projects/index.get.ts:8-21`, `server/api/projects/[id].get.ts:10-17` | La lecture des projets brouillons ne vérifie pas la session. |
| Critique | `server/utils/auth.ts:4`, `server/api/auth/login.post.ts:11`, `server/api/auth/me.get.ts:3`, `server/api/upload.post.ts:7` | La signature et la vérification JWT utilisent un secret de repli codé en dur en cas de configuration manquante. |
| Haute | `server/api/upload.post.ts:13,59-65,84-98`, `server/api/articles/index.post.ts:7`, `server/api/articles/[id].patch.ts:11` | La validation de fichier repose sur le MIME déclaré et reprend l’extension d’origine. Le chemin relatif renvoyé est incompatible avec le champ image des articles. |
| Haute | `server/api/contact.post.ts:18-21,35-58`, `.env.example:19` | Le mail HTML interpole des champs utilisateur. La route journalise les coordonnées, renvoie le message d’erreur SMTP au client et utilise un nom de variable destinataire différent de l’exemple. |
| Haute | `server/api/auth/login.post.ts:8-13`, `server/api/contact.post.ts:4-13` | Les schémas ne plafonnent pas les champs concernés et les handlers n’appliquent pas de limitation de débit. Les éventuelles limites du proxy restent à vérifier. |
| Moyenne | `server/api/articles/batch.post.ts:22-35`, `server/api/projects/batch.post.ts:22-35` | Les opérations groupées exécutent les mutations séquentiellement sans transaction englobante. |
| Moyenne | `server/modules/articles/infrastructure/prisma-article.repository.ts:19-26`, `server/modules/projects/infrastructure/prisma-project.repository.ts:20-27` | La recherche par slug omet la locale, alors que le schéma impose l’unicité par couple locale et slug. Un résultat ambigu entre contenus est possible (hypothèse). |
