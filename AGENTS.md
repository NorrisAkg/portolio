# AGENTS.md — Portfolio personnel

Source de vérité unique du dépôt. Règles détaillées à consulter selon la tâche :
- `.claude/rules/architecture.md` (Clean Architecture backend)
- `.claude/rules/frontend-conventions.md` (Vue 3, Nuxt 4, Nuxt UI v4)
- `.claude/rules/jsx-to-vue-translation.md` (traduction maquettes `template/`)
- `.claude/rules/adr-format.md` (format ADR dans `docs/adr/`)

## 1. Frontière Critique d'Édition (Autorité Projet)

- **Lecture + Écriture autorisées** : `frontend/**`, `backend/**` (dans le périmètre des stories validées), `shared/types/**`, `shared/utils/**`, `tests/**` (tests sans BDD live), `docs/**` (hors ADR existants), configs racine (`nuxt.config.ts`, `package.json`, `pnpm-workspace.yaml`, `.env.example`).
- **Lecture seule stricte (sauf dérogation explicite de l'humain)** : `server/**`, `prisma/**`, `template/**`, ADR déjà rédigés dans `docs/adr/`.
- **Interdits absolus** : modifier `server/` ou `prisma/` sans autorisation explicite, exécuter `prisma migrate` / `prisma db push` / `db:seed` sans validation, exposer `.env` ou `logs/`, pousser sur `main`.
- **Écart ou bug backend détecté** : le consigner dans `docs/api-feedback.md` (fichier:ligne) sans modifier `server/`.

## 2. Stack & Versions

- **Runtime & Gestionnaire** : Node.js `v22.17.1`, `pnpm` `10.22.0` (`~/.nvm/versions/node/v22.17.1/bin/pnpm` si absent du `PATH`).
- **Frontend** : Nuxt `^4.4.6` (`frontend/app/`), Vue `^3.5.34`, Vue Router `^5.0.7`, `@nuxt/ui` `^4.8.0` (Tailwind CSS v4), `@nuxtjs/i18n` `^10.3.0` (`fr` défaut, `en` préfixé), `@nuxt/image` `^2.0.0`, `@nuxt/icon` `^2.2.2`, `@nuxtjs/google-fonts` `^3.2.0`.
- **Backend cible** : NestJS 11 et Prisma 7.8 dans `backend/` avec MySQL 8 et `@prisma/adapter-mariadb`.
- **Backend transitoire (Nitro)** : Clean Architecture manuelle sans framework dans `server/`, Zod `^4.4.3`, `jsonwebtoken` `^9.0.3`, `bcryptjs` `^3.0.3`, `nodemailer` `^7.0.13`.
- **Données transitoires** : PostgreSQL + Prisma `^7.8.0` (`@prisma/client`, `@prisma/adapter-pg`, `@prisma/config`, `pg` `^8.22.0`).
- **Qualité** : TypeScript `^6.0.3` (4 contextes TS Nuxt), `vue-tsc` `^3.3.1`, ESLint `^10.4.0` (`@nuxt/eslint` `^1.15.2`). Tests avec le lanceur Node.js, des doublures HTTP et une base MySQL jetable pour les tests de persistance.

## 3. Commandes Exactes

```bash
pnpm install --frozen-lockfile
pnpm dev                     # Frontend Nuxt (3000)
pnpm dev:backend             # NestJS (3001)
pnpm dev:legacy              # API Nitro et fichiers existants (3002)
pnpm build                   # Builds indépendants de Nuxt et NestJS
pnpm build:legacy            # Bundle de l’API Nitro transitoire
pnpm typecheck
pnpm lint
pnpm test
pnpm --filter @portfolio/frontend test:integration    # Après les builds
pnpm --filter @portfolio/backend db:validate           # Vérifie le schéma MySQL
# Validation humaine explicite requise pour prisma migrate, db push et db:seed.
```

Les deux lockfiles sont actuellement suivis. La baseline utilise `pnpm-lock.yaml` avec `pnpm install --frozen-lockfile` (voir `docs/ai/DIAGNOSTIC.md`).

## 4. Architecture (10 lignes) & Règle de Dépendance

1. Le workspace pnpm contient les applications `frontend/` et `backend/`.
2. `frontend/app/pages/` expose la vitrine bilingue et le back-office.
3. Les composables frontend conservent les contrats des appels `/api/*`.
4. Le middleware `auth` vérifie le cookie via une requête Nitro liée à la requête SSR et transmet les suppressions de cookie au navigateur.
5. Le serveur Nuxt relaie l'ensemble des routes `/api/*` et `/uploads/*` à NestJS (`backend/`). Sa route de disponibilité MySQL directe est `/api/health/ready`.
6. Les médias téléversés via `POST /api/upload` sont stockés sur disque local (`public/uploads/`, servis sous `/uploads/*` — cible validée, sans Cloudinary).
7. Les types et utilitaires isomorphes restent dans `shared/`.
8. L’API Nitro transitoire (`server/`) utilise ses repositories PostgreSQL et ses use-cases existants.
9. Le fournisseur de données NestJS (`backend/src/database.service.ts`) utilise le client généré depuis `backend/prisma/schema.prisma`.
10. Les traductions d’articles et de projets ont leurs propres tables et contraintes d’unicité par locale.

**Règle de dépendance stricte**
- Présentation → application → domaine ← infrastructure. Le domaine n’importe ni le framework HTTP, ni Prisma, ni Zod.
- Les applications communiquent par HTTP. Les types et utilitaires partagés restent indépendants des applications.

## 5. Conventions Clés

- **Vue / Nuxt** : `<script setup lang="ts">` exclusivement, composants PascalCase par domaine, primitives Nuxt UI v4 prioritaires (aucune autre lib UI), états `pending` / `error` / vide obligatoires sur chaque `useFetch`.
- **Imports `shared/`** : utiliser l’alias Nuxt `#shared/...` ou l'auto-import — jamais de chemins relatifs `../../../../shared/...` qui cassent le bundle Rollup Nitro.
- **Auth & Stockage client** : passer uniquement par `useAuth()` ; jamais de `localStorage`/`sessionStorage` direct (`useCookie`/`useState`).
- **Typage** : zéro `any` dans le nouveau code ; aligner `shared/types/` sur `server/api/` (schémas Zod) et `prisma/schema.prisma`.
- **Git & Livraison** : branches `<type>/<ID>-<slug>` depuis `main` ; commits atomiques en **Conventional Commits** (`feat:`, `fix:`, `refactor:`, `test:`, `docs:`, `chore:`) ≤ 72 caractères ; jamais de `git add -A` aveugle sans revue `git status`.

## 6. Zones Sensibles

- **Secrets & Logs (NE JAMAIS LIRE/AFFICHER/COMMITTER)** : `.env` (présent localement, non suivi), `logs/combined.log` et `logs/error.log`.
- **Hotspots & Fichiers volumineux sans tests** : `frontend/app/pages/admin/index.vue` (733 l.), `frontend/app/pages/admin/projects/[id].vue` (506 l.), `frontend/app/pages/admin/projects/create.vue` (452 l.), `frontend/app/pages/blog/[slug].vue` (345 l.), `frontend/app/pages/admin/articles/[slug].vue` (336 l.), `frontend/app/pages/index.vue` (modifié 8 fois).
- **Sécurité critique identifiée** : `server/api/projects/**` (brouillons `DRAFT` accessibles sans auth), `server/utils/auth.ts:4` (fallback `JWT_SECRET` côté Nitro), `server/api/upload.post.ts` (SVG/extensions).

## 7. Équipe d'Agents

Définitions sources dans `docs/ai/agents/<role>.md`. Adaptateurs Codex dans `.codex/agents/<role>.toml` et Antigravity dans `.agents/agents/<role>/agent.md`. Régénérer les adaptateurs si la source change. Le brief de chaque délégation doit préciser la story et son périmètre d’écriture. Dans les fiches antérieures à la séparation, `app/` désigne maintenant `frontend/app/`. Les commandes de cette page font autorité.

| Rôle | Fichier source | Permissions | Responsabilité unique |
|---|---|---|---|
| `architect` | `docs/ai/agents/architect.md` | Lecture seule | Conçoit le plan technique, découpe en tâches, garantit frontières & Clean Architecture |
| `implementer` | `docs/ai/agents/implementer.md` | Lecture, écriture, exécution | Implémente les tâches validées de façon minimale et réversible (TDD) |
| `test-engineer` | `docs/ai/agents/test-engineer.md` | Lecture, écriture, exécution | Écrit les tests d'acceptation et unitaires et maintient la suite verte |
| `reviewer` | `docs/ai/agents/reviewer.md` | Lecture, exécution | Relit `git diff` (qualité, perf N+1, types, conformité `AGENTS.md`) |
| `security-auditor` | `docs/ai/agents/security-auditor.md` | Lecture, exécution | Audite auth, XSS/CSP, uploads, secrets et vulnérabilités `npm audit` |
