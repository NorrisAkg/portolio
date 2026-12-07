# Backlog priorisé du portfolio

Score = valeur métier × risque évité ÷ points. Valeur et risque sont estimés de 1 à 5. Les stories prêtes et celles qui attendent une dérogation sont ordonnées par score dans leurs sections respectives, avec S1-01 en tête pour rétablir la baseline.

## Nouveau cap · Nuxt, NestJS et MySQL

Structure cible du dépôt

```text
portfolio/
├── frontend/   Nuxt, rendu SSR, vitrine FR/EN et administration
└── backend/    NestJS, API HTTP, accès MySQL, contact et médias
```

Le frontend conserve des appels à `/api/*` et des références à `/uploads/*` sur la même origine. Le routage transmet ces chemins à NestJS, y compris pour les appels SSR avec une session admin. Les tests doivent couvrir le transfert des cookies dans les deux sens et l’accès aux médias. NestJS devient l’unique implémentation de l’API après la vérification de parité des 22 handlers recensés dans `server/api/`.

Conserver Prisma est l’option proposée. Le schéma MySQL doit préserver les UUID, traductions FR/EN, relations et contraintes d’unicité. Il faut dimensionner explicitement le stockage des contenus Markdown et des URL, puis vérifier le comportement des comparaisons de slugs et d’emails avec la collation choisie. [Connecteur MySQL Prisma](https://www.prisma.io/docs/orm/v7/core-concepts/supported-databases/mysql)

### Sprint de fondation validé

| Story | Points | Critère Given / When / Then | Rôles |
|---|---|---|---|
| **S1-01** En tant que mainteneur, je veux isoler Nuxt dans `frontend/` afin de retrouver un build vérifiable et une première suite. | 3 | **Given** un checkout propre, **When** les dépendances sont installées et les vérifications lancées, **Then** le build Nitro, le lint, le typage et les tests de base passent depuis le nouveau dossier. | architect, test-engineer, implementer, reviewer |
| **MIG-01** En tant que mainteneur, je veux une API NestJS indépendante dans `backend/` afin de brancher progressivement les modules métier. | 2 | **Given** les deux applications en local, **When** Nuxt appelle une route de vérification NestJS en SSR et dans le navigateur, **Then** les réponses passent par le routage prévu et les deux applications se construisent indépendamment. | architect, test-engineer, implementer, reviewer |
| **MIG-02** En tant que mainteneur, je veux un schéma MySQL vérifiable afin de préserver les données métier lors de la bascule. | 3 | **Given** une instance MySQL jetable autorisée et des fixtures bilingues avec un article long, **When** le schéma et les opérations de lecture et d’écriture sont vérifiés, **Then** les textes complets, les relations et les contraintes d’unicité sont préservés. | architect, test-engineer, implementer, reviewer |

Résultat sur `feat/MIG-01-nuxt-nest-mysql` le 3 décembre 2026

- **S1-01 livré.** Nuxt est dans `frontend/`. Les builds Nuxt, NestJS et Nitro transitoire passent. Le test unitaire vérifie trois cas de slugification avec le lanceur Node.
- **MIG-01 livré.** Le test d’intégration HTTP vérifie `/api/health` via NestJS, le SSR de l’accueil dans les deux langues sur une doublure de l’API Nitro, les redirections et cookies admin, le multipart et les médias.
- **MIG-02 livré.** Prisma valide le schéma et les tests passent sur MySQL 8.0.46 isolé. Les fixtures vérifient les UUID, les textes longs et bilingues, les relations et l’unicité par locale. La migration initiale a été appliquée uniquement à cette base de test.

### Incréments suivants

| Story | Points | Critère Given / When / Then | Rôles |
|---|---|---|---|
| **MIG-03 · livré** En tant qu’administrateur, je veux gérer ma session via NestJS afin de retrouver les écrans protégés. | 3 | Connexion, déconnexion, compatibilité JWT et cookie SSR vérifiés dans les deux locales. Un compte PostgreSQL de test s’authentifie avec la même empreinte bcrypt grâce à un rôle en lecture seule. Les comptes réels seront repris dans MySQL avec MIG-07. | architect, test-engineer, implementer, reviewer, security-auditor |
| **MIG-04 · livré** En tant que lecteur et éditeur, je veux retrouver les articles FR/EN afin de conserver la lecture et l’administration du blog. | 5 | **Given** des articles publiés et des brouillons, **When** le frontend liste, consulte et modifie les articles, **Then** les contrats HTTP, la pagination, les traductions et les droits sont couverts par les tests. | architect, test-engineer, implementer, reviewer, security-auditor |
| **MIG-05 · livré** En tant que visiteur et administrateur, je veux retrouver les projets et technologies afin de conserver la vitrine et sa gestion. | 5 | **Given** des projets FR/EN et des technologies liées, **When** le frontend liste, consulte et gère les projets, **Then** les fonctionnalités existantes passent et l’accès aux brouillons exige une session admin. | architect, test-engineer, implementer, reviewer, security-auditor |
| **MIG-06 · livré** En tant que visiteur ou administrateur, je veux utiliser le contact et les médias afin de conserver l’envoi de demandes et les couvertures. | 3 | **Given** un SMTP simulé et un stockage de test, **When** le frontend envoie un message, téléverse une image puis la charge, **Then** le résultat de l’envoi et les chemins des médias sont cohérents de bout en bout. | architect, test-engineer, implementer, reviewer, security-auditor |
| **MIG-07 · livré, 66 lignes identiques sur la copie historique** En tant que propriétaire, je veux vérifier la reprise afin de retrouver les contenus et médias à la bascule. | 5 si reprise validée | **Given** un export autorisé et des copies de travail, **When** la reprise est répétée, **Then** les volumes, identifiants, relations, traductions et références médias sont vérifiés. La décision sur les comptes existants est incluse. | architect, test-engineer, implementer, reviewer |
| **MIG-08 · bascule locale livrée et vérifiée** En tant que mainteneur, je veux basculer entièrement l’API vers NestJS afin d’avoir deux applications indépendantes. | 3 | **Given** les contrats vérifiés et la suppression des anciens fichiers validée, **When** le routage est basculé, **Then** le frontend fonctionne avec NestJS seul et la procédure de retour arrière utilise les versions et données précédentes. | architect, test-engineer, implementer, reviewer |

Le périmètre de reprise inclut les comptes, articles, projets et médias existants. MIG-07 doit vérifier la compatibilité d’une copie des données et fichiers avant la bascule. Les changements dans `server/` et `prisma/` et l’application de migrations sur une autre base restent soumis aux autorisations définies dans `AGENTS.md`.

## Sprint 1 post-bascule · Stabilisation, Sécurité & Rendu

Le sprint consolide la baseline (build + tests unitaires des mappers UI + lockfile unique `pnpm`), verrouille la non-régression sécurité front/back (`S1-02`, `S1-04`) et rétablit le rendu Markdown `<MDC>` sécurisé, `<UApp>` et la cohérence i18n (`S1-03`, `S1-05`).

### [S1-01 · livré] Rétablir une baseline verte & tester les mappers UI · 3 points · 5 × 5 ÷ 3 = 8,33

En tant que responsable technique, je veux un build de production et une suite unitaire couvrant la slugification et les mappers UI d'articles et projets afin de vérifier les changements suivants dans un environnement reproductible.

- **Given** un checkout avec le lockfile unique `pnpm-lock.yaml` et les dépendances installées, **When** le build, le lint et le typage s’exécutent, **Then** les builds Nuxt/NestJS et les trois commandes se terminent avec un code 0.
- **Given** des cas de slugification et de mapping bilingue FR/EN (`article-mapper`, `project-mapper`), **When** `pnpm test` est lancé, **Then** `14` tests unitaires frontend + `3` tests backend s'exécutent au vert sans base réelle.
- Rôles · architect, test-engineer, implementer, reviewer.

### [S1-02 · livré] Retirer les identifiants de la page de connexion · 1 point · 5 × 5 ÷ 1 = 25

En tant que propriétaire du portfolio, je veux retirer les identifiants de démonstration de l’interface publique afin de limiter l’exposition du back-office.

- **Given** une visite anonyme, **When** la page de connexion (`/admin/login`, `/en/admin/login`) et ses assets client `/_nuxt/*.js` sont chargés, **Then** ils ne contiennent aucun identifiant de démonstration (`admin@portfolio.local` retiré), le formulaire est protégé contre les fuites GET pré-hydratation (`method="post"`) et conserve ses états attendus (`login-page.test.mjs` + `routing.test.mjs` verts).
- Rôles · architect, test-engineer, implementer, reviewer, security-auditor.

### [S2-01] Traiter les avis de sécurité prioritaires · 3 points · 5 × 5 ÷ 3 = 8,33

En tant que responsable technique, je veux qualifier les alertes du graphe pnpm et corriger les plus urgentes afin de réduire le risque posé par les dépendances déployées.

- **Given** le rapport natif sur le lockfile, **When** les chemins critiques et hauts sont triés puis traités par mises à jour compatibles, **Then** les avis critiques sont qualifiés, les mises à jour compatibles dans le périmètre sont appliquées et les écarts restants alimentent le backlog. Le build, les tests, le lint et le typage passent après mise à jour.
- Rôles · architect, test-engineer, implementer, reviewer, security-auditor.

## Stories à suivre

| ID et story | Points et priorité | Critère Given / When / Then | Rôles |
|---|---|---|---|
| **S1-03** En tant que lecteur, je veux lire les articles formatés afin de consulter leurs titres, listes et extraits de code. | 3 · 5 × 4 ÷ 3 = 6,67 | **Given** un article avec du Markdown, **When** le détail est rendu, **Then** les éléments utiles s’affichent et le rendu neutralise le contenu actif. | architect, test-engineer, implementer, reviewer, security-auditor |
| **S1-06** En tant que visiteur, je veux connaître le résultat réel de ma demande afin de savoir si le message a été envoyé. | 2 · 4 × 3 ÷ 2 = 6 | **Given** une réponse positive, une réponse `sent: false` ou une erreur, **When** le formulaire reçoit le résultat, **Then** il affiche un retour distinct dans la locale active et garde le brouillon si l’envoi échoue. | architect, test-engineer, implementer, reviewer |
| **S2-02** En tant que visiteur, je veux ouvrir le détail d’un projet afin de lire l’étude de cas. | 3 · 4 × 3 ÷ 3 = 4 | **Given** un projet publié, **When** j’ouvre sa carte ou son URL localisée, **Then** son détail s’affiche. Les contenus absents ou inaccessibles produisent l’état prévu. Dépend de S1-04a. | architect, test-engineer, implementer, reviewer |
| **S2-05** En tant qu’administrateur, je veux parcourir tous les articles afin de gérer ceux au-delà de la première page. | 3 · 4 × 3 ÷ 3 = 4 | **Given** plus d’une page d’articles pour un statut, **When** je change de page, **Then** je peux atteindre chaque article et les actions ciblent les bonnes lignes. | architect, test-engineer, implementer, reviewer |
| **S1-05** En tant que visiteur, je veux des libellés cohérents afin de lire le portfolio dans la langue choisie. | 2 · 3 × 2 ÷ 2 = 3 | **Given** FR et EN, **When** j’ouvre l’accueil et la liste de projets, **Then** les sections et libellés sont localisés sans numérotation en double. | architect, test-engineer, implementer, reviewer |
| **S2-06 · livré** En tant que mainteneur, je veux un lockfile de référence afin d’obtenir le même graphe de dépendances d’une installation à l’autre. | 1 · 2 × 1 ÷ 1 = 2 | **Given** le choix de pnpm validé et les scripts documentaires vérifiés, **When** une installation gelée est lancée, **Then** seul `pnpm-lock.yaml` est suivi (`package-lock.json` supprimé, test `lockfile.test.mjs` vert). | architect, implementer, reviewer |
| **S2-03** En tant que mainteneur, je veux retirer les fixtures et modules confirmés inutilisés afin de simplifier la maintenance. | 2 · 2 × 1 ÷ 2 = 1 | **Given** un inventaire de leurs consommateurs, **When** les éléments inactifs sont retirés, **Then** la suite et le build passent et les routes publiques et admin fonctionnent. | architect, test-engineer, implementer, reviewer |
| **S2-07** En tant que mainteneur, je veux partager la logique de formulaire répétée afin de faire évoluer création et édition ensemble. | 5 · 2 × 2 ÷ 5 = 0,8 | **Given** les formulaires bilingues actuels, **When** la logique commune est extraite, **Then** la création, l’édition et l’upload conservent leurs comportements observables. | architect, test-engineer, implementer, reviewer |

## Stories soumises à dérogation backend

La validation d’une story doit préciser les fichiers autorisés. Appliquer une migration exige une validation distincte.

| ID et story | Points et priorité | Critère Given / When / Then | Rôles |
|---|---|---|---|
| **S1-04a** En tant qu’administrateur, je veux réserver les brouillons à l’administration afin de maîtriser leur diffusion. | 2 · 5 × 5 ÷ 2 = 12,50 | **Given** un brouillon et un projet publié, **When** une session anonyme ou administratrice consulte liste et détail, **Then** seuls les accès attendus pour chaque rôle réussissent. | architect, test-engineer, implementer, reviewer, security-auditor |
| **S1-04b** En tant qu’administrateur, je veux une configuration JWT obligatoire afin de protéger l’authentification. | 3 · 5 × 5 ÷ 3 = 8,33 | **Given** une configuration absente ou valide, **When** la connexion et les contrôles de session sont exercés, **Then** l’absence de secret échoue de manière sûre et une session valide fonctionne. Aligner le seed des comptes si le périmètre Prisma est validé. | architect, test-engineer, implementer, reviewer, security-auditor |
| **S1-04e** En tant qu’éditeur, je veux enregistrer la couverture téléversée afin de publier un article illustré. | 2 · 4 × 4 ÷ 2 = 8 | **Given** un fichier accepté et son URL d’upload, **When** je crée et édite un article, **Then** l’API accepte et restitue une référence conforme au contrat. Dépend de S1-04c. | architect, test-engineer, implementer, reviewer, security-auditor |
| **S1-04c** En tant qu’administrateur, je veux un upload validé côté serveur afin de protéger le stockage public. | 3 · 5 × 4 ÷ 3 = 6,67 | **Given** la liste des formats d’image autorisés, **When** le serveur reçoit des fichiers valides et invalides, **Then** seuls les fichiers conformes sont stockés et l’URL correspond au type retenu. | architect, test-engineer, implementer, reviewer, security-auditor |
| **S1-04d** En tant que propriétaire, je veux un formulaire transmis de manière sûre afin de protéger les coordonnées et le destinataire. | 3 · 4 × 4 ÷ 3 = 5,33 | **Given** des saisies utilisateur et un SMTP simulé, **When** la route transmet ou échoue, **Then** le contenu utilisateur reste du texte et les coordonnées et détails SMTP ne fuient pas. | architect, test-engineer, implementer, reviewer, security-auditor |
| **S2-04** En tant que mainteneur, je veux borner l’usage des routes publiques afin de limiter les abus. | 3 · 4 × 4 ÷ 3 = 5,33 | **Given** des plafonds et limites approuvés, **When** les demandes valides et excessives sont soumises avec des doublures locales, **Then** les demandes excessives sont refusées et les cas valides passent. | architect, test-engineer, implementer, reviewer, security-auditor |
| **S2-08** En tant que lecteur, je veux une résolution de slug locale afin d’obtenir le bon contenu. | 3 · 3 × 3 ÷ 3 = 3 | **Given** un slug utilisé par deux contenus dans des langues différentes, **When** le détail est demandé dans chaque langue, **Then** la bonne traduction est résolue selon le contrat validé. | architect, test-engineer, implementer, reviewer |
| **S3-01** En tant qu’administrateur, je veux des actions groupées cohérentes afin de retrouver un état prévisible en cas d’échec. | 5 · 4 × 3 ÷ 5 = 2,40 | **Given** un lot et une erreur sur un des éléments, **When** l’opération s’exécute, **Then** l’état final et le résultat respectent la règle d’atomicité validée. | architect, test-engineer, implementer, reviewer |
| **S3-02** En tant que mainteneur, je veux tracer l’évolution du schéma afin de reproduire une base. | 5 · 3 × 4 ÷ 5 = 2,40 | **Given** un plan de migration initiale et de reprise de schéma approuvé, **When** le plan est exécuté sur une base jetable autorisée, **Then** l’état attendu et le retour arrière sont vérifiés. | architect, test-engineer, implementer, reviewer |
| **S3-03** En tant que mainteneur, je veux vérifier les requêtes de listes afin de maîtriser leur coût. | 3 · 2 × 3 ÷ 3 = 2 | **Given** des plans d’exécution représentatifs hors production, **When** les filtres usuels sont évalués, **Then** les index retenus sont justifiés par les mesures et vérifiés sur une base jetable autorisée. | architect, test-engineer, implementer, reviewer |
