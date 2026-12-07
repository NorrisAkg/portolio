# Architecture Réelle — Portfolio Nuxt 4 Full-Stack

*Cartographie factuelle extraite du code source au commit `d5c0a82` (`main`). Toute déduction non directement observable dans le code est marquée `(hypothèse)`.*

---

## Architecture active après bascule NestJS & MySQL (`MIG-08`)

```mermaid
flowchart LR
  Browser[Navigateur] --> Nuxt[frontend/ Nuxt SSR]
  Nuxt -->|"/api/* et /uploads/*"| Nest[backend/ NestJS 11]
  Nest --> MySQL[(MySQL 8)]
  Nest --> Uploads[("Stockage disque local public/uploads/ (cible validée)")]
  Nest --> SMTP[Serveur SMTP via nodemailer]
```

Depuis `MIG-08`, le serveur Nuxt (`frontend/server/`) relaie toutes les routes `/api/*` (`health`, `auth`, `articles`, `projects`, `technologies`, `contact`, `upload`) ainsi que `/uploads/*` à l'API NestJS (`backend/`). Le stockage des images téléversées sur disque local (`public/uploads/` servi via `/uploads/*`) est confirmé comme cible pérenne (sans Cloudinary). L'ancien backend Nitro (`server/`) subsiste en lecture seule transitoire pour référence et retour arrière (sauf dérogation explicite de sécurité `S1-04`). Le relevé ci-dessous conserve également la cartographie historique du monolithe initial.

## 1. Vue d'ensemble des Modules et Couches

Le projet est un monolithe full-stack **Nuxt 4** (`nuxt.config.ts:1-82`) organisé en 4 contextes TypeScript distincts (`tsconfig.json:4-17` : `app`, `server`, `shared`, `node`).

```mermaid
flowchart TD
  subgraph ClientSSR["Frontend Nuxt 4 (app/)"]
    Pages["Pages publiques & /admin/* (app/pages/)"]
    Comp["Composants UI (app/components/)"]
    Composables["Composables: useArticles, useProjects, useAuth, useMobileMenu"]
    AuthMW["Middleware universel auth.ts"]
  end

  subgraph Shared["Code Partagé Isomorphe (shared/)"]
    SharedTypes["DTO & Types: article.ts, project.ts, user.ts"]
    SharedUtils["Utilitaires: slugify.ts"]
  end

  subgraph Nitro["Backend Nitro (server/)"]
    API["Contrôleurs HTTP H3 + Zod (server/api/**)"]
    AuthUtil["requireAdmin & handleDomainError (server/utils/)"]
    DI["Conteneur DI manuel (server/plugins/di.ts & server/shared/container.ts)"]

    subgraph CleanArch["Modules Clean Architecture (server/modules/)"]
      AppLayer["Application: 14 Use-Cases (articles & projects)"]
      DomainLayer["Domain: Entities (Article, Project), Repo Interfaces, DomainError"]
      InfraLayer["Infrastructure: PrismaArticleRepository, PrismaProjectRepository, Mappers"]
    end

    DirectHandlers["Routes hors modules: auth/*, technologies, contact, upload"]
  end

  subgraph External["Persistance & Services Externes"]
    PG[("PostgreSQL via @prisma/adapter-pg")]
    FS[("Disque local: public/uploads/ & logs/")]
    SMTP["Serveur SMTP via nodemailer"]
  end

  Pages --> AuthMW
  Pages --> Comp
  Pages --> Composables
  Composables --> SharedTypes
  Pages --> SharedUtils
  Composables -->|"$fetch / useFetch (/api/*)"| API

  API --> AuthUtil
  API -->|"useContainer().resolve()"| DI
  DI --> AppLayer
  AppLayer --> DomainLayer
  InfraLayer -.->|"implémente"| DomainLayer
  DI -.->|"injecte"| InfraLayer
  InfraLayer --> PG

  API --> DirectHandlers
  DirectHandlers -->|"accès direct prisma.user / prisma.technology"| PG
  DirectHandlers -->|"fs.writeFileSync"| FS
  DirectHandlers -->|"nodemailer.createTransport"| SMTP
```

### État réel des règles de dépendance
- **Modules `articles` et `projects`** (`server/modules/articles/`, `server/modules/projects/`) : respectent la séparation 4 couches (`domain` ← `application` ← `api`, et `infrastructure` → `domain`). Le domaine Projets importe un type partagé (`server/modules/projects/domain/project.entity.ts:1`), ce que la règle de dépendance autorise.
- **Routes hors Clean Architecture** : `server/api/auth/login.post.ts:17`, `server/api/technologies/index.get.ts:5`, `server/api/contact.post.ts:24` et `server/api/upload.post.ts:96` accèdent directement à `prisma`, `nodemailer` ou `node:fs` sans passer par `server/modules/` ni `useContainer()`.
- **Traduction des erreurs** : `server/utils/handle-errors.ts:2` importe directement `Prisma` depuis `@prisma/client` pour convertir `P2002` (409), `P2025` (404), `P2003` (400) et `P1000/P1001` (503) en erreurs HTTP H3.

---

## 2. Flux Principaux

### 2.1 Lecture publique multilingue (SSR/CSR)
```mermaid
sequenceDiagram
  participant Browser as Navigateur
  participant NuxtSSR as Page Vue + Composable (app/)
  participant H3 as Route GET /api/articles (server/api/)
  participant UC as ListArticlesUseCase
  participant Repo as PrismaArticleRepository
  participant DB as PostgreSQL

  Browser->>NuxtSSR: GET /blog (ou /en/blog)
  NuxtSSR->>H3: useFetch("/api/articles?page=1&limit=10")
  H3->>H3: Validation Zod + force status="PUBLISHED" (index.get.ts:21)
  H3->>UC: execute({ status: "PUBLISHED", page, limit })
  UC->>Repo: findAll({ status, page, limit })
  Repo->>DB: SELECT articles + translations + COUNT(*) en parallèle
  DB-->>Repo: Lignes SQL + total
  Repo-->>UC: PaginatedResult<Article> via ArticleMapper.toDomain()
  UC-->>H3: toJSON() + meta { total, page, limit, totalPages }
  H3-->>NuxtSSR: JSON sérialisé
  NuxtSSR-->>Browser: HTML rendu dans la locale active (langue active, sinon première traduction)
```

- **Résolution linguistique** : les endpoints API retournent toutes les traductions disponibles (`translations[]`). La sélection de la langue active (`fr` ou `en`, avec repli sur `translations[0]`) est effectuée côté frontend dans `app/composables/useArticles.ts:73-80` et `app/composables/useProjects.ts:21-28`.

### 2.2 Authentification Admin & Mutation protégée
1. **Connexion** (`POST /api/auth/login` — `server/api/auth/login.post.ts:13-66`) : valide `{ email, password }` via Zod, charge `prisma.user.findUnique`, vérifie le hash via `bcrypt.compare`, signe un JWT (`expiresIn: '7d'`) et pose le cookie `auth_token` (`httpOnly: true`, `sameSite: 'lax'`, `secure` en production).
2. **Garde de navigation** (`app/middleware/auth.ts:1-23`) : déclarée sur les pages admin, avec traitement particulier de la page de connexion dans le middleware. Appelle `useAuth().fetchMe()` qui utilise `useRequestFetch()('/api/auth/me')` (`app/composables/useAuth.ts:9-10`) pour transmettre le cookie `httpOnly` lors du rendu serveur.
3. **Écriture back-office** (`POST`/`PATCH`/`DELETE` sur `/api/articles/*` et `/api/projects/*`) : vérifie `requireAdmin(event)` (`server/utils/auth.ts:6-27`), valide les paramètres et le corps avec Zod, résout le use-case depuis `useContainer()`, persiste les traductions en `upsert`/`deleteMany` Prisma, et retourne l'entité sérialisée via `toJSON()`.
4. **Actions groupées (`batch`)** : `POST /api/articles/batch` (`server/api/articles/batch.post.ts:13-48`) et `POST /api/projects/batch` bouclent séquentiellement sur `publish`, `unpublish` ou `delete` sans transaction englobante.

### 2.3 Téléversement d'images (`POST /api/upload`)
- `app/components/admin/AdminImageUpload.vue:67-72` envoie un `FormData` multipart vers `POST /api/upload`.
- `server/api/upload.post.ts:17-118` valide le JWT (`auth_token` ou header `Bearer`), contrôle `file.type` et la taille (`<= 10 Mo`), écrit le binaire dans `public/uploads/<timestamp>-<nom>.<ext>` et retourne `{ url: "/uploads/..." }`.

### 2.4 Formulaire de contact (`POST /api/contact`)
- `app/components/ContactSection.vue:15-31` poste `{ name, email, message }` vers `POST /api/contact`.
- `server/api/contact.post.ts:10-59` valide le payload via Zod ; si `SMTP_HOST`, `SMTP_USER` et `SMTP_PASS` sont définis, envoie un email via `nodemailer`, sinon répond `{ success: true, sent: false }`. La route journalise le nom et l’adresse email à la réception (`server/api/contact.post.ts:21`).

---

## 3. Inventaire des Points d'Entrée

### Pages Frontend (`app/pages/`)
| Route URL | Fichier | Layout / Middleware | Source de données |
|---|---|---|---|
| `/` (`/en`) | `app/pages/index.vue` | `default` | `getProjectsList({ featured: true })`, `getArticlesList({ limit: 3 })` |
| `/projects` (`/en/projects`) | `app/pages/projects/index.vue` | `default` | `getProjectsList()` |
| `/blog` (`/en/blog`) | `app/pages/blog/index.vue` | `default` | `useFetch('/api/articles')` paginé (`limit: 10`) |
| `/blog/:slug` | `app/pages/blog/[slug].vue` | `default` | `getArticleBySlug(slug)` + `getArticlesList()` |
| `/admin/login` | `app/pages/admin/login.vue` | `false` / `auth` | `useAuth().login()` |
| `/admin` | `app/pages/admin/index.vue` | `admin` / `auth` | Articles (`PUBLISHED` + `DRAFT`), Projets (`PUBLISHED` et `DRAFT`, requêtes séparées), Actions batch |
| `/admin/articles/create` | `app/pages/admin/articles/create.vue` | `admin` / `auth` | `POST /api/articles`, `POST /api/upload` |
| `/admin/articles/:slug` | `app/pages/admin/articles/[slug].vue` | `admin` / `auth` | `GET`/`PATCH`/`POST publish|unpublish` `/api/articles/:id` |
| `/admin/projects/create` | `app/pages/admin/projects/create.vue` | `admin` / `auth` | `GET /api/technologies`, `POST /api/projects` |
| `/admin/projects/:id` | `app/pages/admin/projects/[id].vue` | `admin` / `auth` | `GET`/`PATCH` `/api/projects/:id`, `GET /api/technologies` |

### Endpoints API (`server/api/`)
- **Articles** : `GET /api/articles`, `POST /api/articles`, `POST /api/articles/batch`, `GET /api/articles/:id` (accepte UUID ou slug), `PATCH /api/articles/:id`, `DELETE /api/articles/:id`, `POST /api/articles/:id/publish`, `POST /api/articles/:id/unpublish`.
- **Projets** : `GET /api/projects`, `POST /api/projects`, `POST /api/projects/batch`, `GET /api/projects/:id` (UUID ou slug), `PATCH /api/projects/:id`, `DELETE /api/projects/:id`, `POST /api/projects/:id/publish`, `POST /api/projects/:id/unpublish`.
- **Taxonomie** : `GET /api/technologies`.
- **Auth** : `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`.
- **Utilitaires** : `POST /api/contact`, `POST /api/upload`.

---

## 4. Modèle de Données (`prisma/schema.prisma`)

Base PostgreSQL accédée via `@prisma/adapter-pg` (`server/shared/prisma.ts:19-21`). **Aucun dossier `prisma/migrations/` n'existe** : le schéma est synchronisé via `prisma db push` (`docs/api-feedback.md:20`).

```mermaid
erDiagram
  users {
    string id PK
    string email UK
    string password
    datetime createdAt
    datetime updatedAt
  }
  articles {
    string id PK
    string image
    string status "DRAFT | PUBLISHED"
    datetime publishedAt
    datetime createdAt
    datetime updatedAt
  }
  article_translations {
    string id PK
    string articleId FK
    string locale "UK(articleId,locale) & UK(locale,slug)"
    string title
    string slug
    string description
    string content
  }
  tags {
    string id PK
    string name UK
    string slug UK
  }
  projects {
    string id PK
    string image
    string tone "cool | warm | navy"
    string year
    string dur
    string githubUrl
    string liveUrl
    boolean featured
    string status "DRAFT | PUBLISHED"
    datetime publishedAt
  }
  project_translations {
    string id PK
    string projectId FK
    string locale "UK(projectId,locale) & UK(locale,slug)"
    string title
    string slug
    string description
    string content
    string outcome
    string durationLabel
  }
  technologies {
    string id PK
    string name UK
    string slug UK
    string icon
  }

  articles ||--o{ article_translations : "Cascade"
  articles }o--o{ tags : "_ArticleToTag (non exploité en code)"
  projects ||--o{ project_translations : "Cascade"
  projects }o--o{ technologies : "_ProjectToTechnology"
```

---

## 5. Intégrations Externes & Infrastructure

| Domaine | Implémentation réelle | Fichiers clés | Variables d'environnement |
|---|---|---|---|
| Base de données | PostgreSQL via `pg.Pool` + `PrismaPg` | `server/shared/prisma.ts`, `prisma.config.ts` | `DATABASE_URL` ou `DATABASE_{HOST,PORT,USER,PASSWORD,NAME}` |
| Authentification | Cookie HTTP-only `auth_token` (JWT HS256 7j) + `bcryptjs` | `server/utils/auth.ts`, `server/api/auth/*` | `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` (seed) |
| Email transactionnel | `nodemailer` direct (module `nuxt-nodemailer` chargé mais inutilisé) | `server/api/contact.post.ts` | `SMTP_{HOST,PORT,USER,PASS,FROM}`, `CONTACT_EMAIL` (`.env.example` nomme `SMTP_TO`) |
| Stockage médias | Disque local `public/uploads/` | `server/api/upload.post.ts` | Aucune |
| Internationalisation | `@nuxtjs/i18n` (`prefix_except_default`, FR par défaut, EN sous `/en`) | `nuxt.config.ts:52-60`, `i18n/locales/{fr,en}.json` | Aucune |
| Polices & Icônes | `@nuxtjs/google-fonts` (`Inter`, `Montserrat`, `JetBrains Mono`) + `@nuxt/icon` | `nuxt.config.ts:32,42-50` | Aucune (requiert réseau au build pour `unifont`) |
| Journalisation | Écriture synchrone `fs.appendFileSync` dans `logs/combined.log` et `logs/error.log` | `server/utils/logger.ts`, `server/plugins/error-handler.ts` | `NODE_ENV` |
