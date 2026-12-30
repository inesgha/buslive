# Journal de BusLive

Une section par phase : ce qui a été fait, pourquoi, et comment le tester.

---

## Phase 0 — Initialisation du monorepo (17/10/2026)

### Ce qui a été fait et pourquoi

- **Monorepo pnpm workspaces** (`apps/*`, `packages/*`). Un seul dépôt et une
  seule installation. Les apps partagent le code de `packages/shared` sans
  publication sur npm.
- **pnpm 10.34.7 via Corepack** (champ `packageManager`). Toute l'équipe utilise
  la même version. pnpm 12 (la plus récente) ne démarre pas avec Corepack 0.34,
  et pnpm 10 est celle qui a le plus de recul avec Expo et Prisma.
  `corepack enable` échoue sans droits administrateur (écriture dans
  `C:\Program Files\nodejs`), d'où l'installation des raccourcis dans
  `%APPDATA%\npm`.
- **`.npmrc`** :
  - `engine-strict` refuse l'installation si la version de Node est trop
    ancienne ;
  - `shell-emulator=true` fait que les scripts `pnpm run` se comportent de la
    même façon sous Windows (au lieu de `cmd.exe`) et sous macOS/Linux.
- **`allowBuilds`** (dans `pnpm-workspace.yaml`) : pnpm n'exécute les scripts
  d'installation que des paquets autorisés. Seul `esbuild` (utilisé par tsup) en
  a besoin.
- **TypeScript 6.0.3 strict** (`tsconfig.base.json`). TypeScript 7 n'est pas
  encore supporté par typescript-eslint ni par ts-jest.
  `noUncheckedIndexedAccess` oblige à vérifier qu'un élément de tableau existe
  avant de l'utiliser.
- **ESLint 10 (flat config) + typescript-eslint + Prettier 3**, avec
  `eslint-config-prettier` pour éviter les conflits entre les deux outils.
  Fins de ligne LF imposées (`.gitattributes`, `.editorconfig`, Prettier) pour
  éviter les faux diffs sous Windows.
- **Husky + lint-staged 16** : avant chaque commit, ESLint (`--fix`) et Prettier
  passent sur les fichiers indexés. lint-staged 17 exige Node 22.22+, d'où la
  version 16.
- **`packages/shared`** :
  - les schémas zod `GeoPointSchema` et `TunisianGeoPointSchema`, plus la
    fonction `isInTunisia`, qui servira à rejeter les positions GPS aberrantes ;
  - les langues `fr`/`ar` avec `isRtl` ;
  - les codes de signalement (`NOT_CAME`, `PASSED`, `FULL`, `DELAYED`,
    `BREAKDOWN`, `STOP_MOVED`).

  Le tout est compilé par **tsup** en ESM (mobile, admin) et CJS (API NestJS),
  et testé avec **Jest + ts-jest** (7 tests).

- **Docker Compose** :
  - PostgreSQL 17.5 + PostGIS 3.5.2, avec les extensions `postgis`, `pg_trgm`
    (recherche approximative de noms d'arrêts) et `unaccent`, et le fuseau
    `Africa/Tunis` ;
  - Adminer optionnel (profil `tools`) ;
  - les identifiants sont lus dans `.env`, et Compose refuse de démarrer s'ils
    manquent.
- **Apps `api`, `mobile`, `admin`** : dossiers réservés (`package.json` minimal +
  README). Le vrai code est généré dans leur phase, avec les versions stables du
  moment.
- **Documentation** :
  - `CLAUDE.md` : règles de travail et conventions ;
  - `docs/ARCHITECTURE.md` : vue d'ensemble, avec la place prévue pour les
    gouvernorats activables et les paiements ;
  - `README.md` ;
  - ce journal.

### Fichiers créés

```
.editorconfig            .env.example           .gitattributes
.gitignore               .npmrc                 .nvmrc
.prettierignore          .prettierrc.json       .husky/pre-commit
.vscode/extensions.json  .vscode/settings.json
CLAUDE.md  JOURNAL.md  README.md  docs/ARCHITECTURE.md
package.json  pnpm-workspace.yaml  pnpm-lock.yaml
tsconfig.base.json  eslint.config.mjs  docker-compose.yml
docker/postgres/init/01-extensions.sql
apps/api/{package.json,README.md}
apps/mobile/{package.json,README.md}
apps/admin/{package.json,README.md}
packages/shared/{package.json,tsconfig.json,tsup.config.ts,jest.config.cjs}
packages/shared/src/{index.ts,geo.ts,geo.test.ts,i18n.ts,i18n.test.ts,reports.ts}
```

Fichier local non versionné : `.env` (copie de `.env.example`).

### Commandes pour lancer et tester

```bash
pnpm install
pnpm build && pnpm typecheck && pnpm test
pnpm lint && pnpm format:check
pnpm db:up
echo "SELECT PostGIS_Lib_Version();" | pnpm db:psql
```

Résultats obtenus : build OK, typecheck OK, 7/7 tests, lint et Prettier sans
erreur. La base est saine (healthy), PostGIS 3.5.2 répond, et la distance
Mahdia–Ksour Essef calculée par PostGIS donne 11,4 km.

### À configurer soi-même

- Changer `POSTGRES_PASSWORD` dans `.env`, ainsi que le mot de passe dans
  `DATABASE_URL`.
- Optionnel : mettre Node à jour en 22.22+ (ou en Node 24 LTS), ce qui
  permettrait de passer à lint-staged 17.
- Installer les extensions VS Code recommandées (ESLint, Prettier,
  EditorConfig).

### Message de commit proposé

```
chore: initialise le monorepo BusLive

- workspaces pnpm (apps/api, apps/mobile, apps/admin, packages/shared)
- TypeScript strict, ESLint, Prettier, Husky + lint-staged
- package shared : schémas zod (GPS, langues, signalements) et tests Jest
- Docker Compose PostgreSQL 17 + PostGIS 3.5
- documentation : README, architecture, règles de travail, journal
```

---

## Phase 1 — API de base (17/10/2026)

### Ce qui a été fait et pourquoi

- **NestJS 12 dans `apps/api`**, compilé en CommonJS (`module: NodeNext`).
  - Préfixe versionné `/api/v1` : une future v2 pourra cohabiter avec la v1 sans
    casser les anciennes versions de l'app mobile.
  - `helmet` ajoute les en-têtes de sécurité.
  - CORS est limité aux origines de `CORS_ORIGINS`.
  - Arrêt propre : les connexions à la base sont fermées à l'arrêt de l'API.
  - Toute cette configuration HTTP est regroupée dans `setup-app.ts`, partagé
    avec les tests e2e, qui vérifient donc exactement ce qui tourne en
    production.
- **Variables d'environnement validées par zod** (`src/config/env.schema.ts`).
  L'API refuse de démarrer si la configuration est invalide, avec un message
  qui liste chaque erreur.
- **Un `.env` par app** : `apps/api/.env` contient `DATABASE_URL`, `PORT` et
  `CORS_ORIGINS`. Le `.env` racine ne sert plus qu'à Docker.
- **Prisma 7.10.1** (dernière version stable ; l'étiquette npm `latest` pointe
  vers une 8.0.0-rc) :
  - la configuration est dans `prisma.config.ts` ;
  - la connexion passe par le driver adapter `@prisma/adapter-pg` ;
  - le client est généré en CJS dans `src/generated/prisma`, ignoré par git et
    régénéré par `pnpm install`.
- **Migration `0_init`** : elle crée les extensions `postgis`, `pg_trgm` et
  `unaccent`. Le script Docker ne s'exécute qu'en local : en production, ce
  sont les migrations qui font foi.
- **Santé avec `@nestjs/terminus`** :
  - `/api/v1/health` (liveness) ne touche pas à la base ;
  - `/api/v1/health/ready` (readiness) interroge PostgreSQL et PostGIS, avec un
    délai maximal de 3 s, et répond 503 en cas de panne.

  Si la base est indisponible au démarrage, l'API démarre quand même et
  `/ready` signale le problème.

- **Swagger** sur `/api/docs`, hors production.
- **Type partagé** `LivenessResponse` (zod) ajouté dans `@buslive/shared`. Il
  sert à l'API et pourra servir à l'admin.

### Écarts par rapport au plan (dus à Node 22.19)

- **Pas de `@nestjs/cli`** : toutes ses versions 12 exigent Node ≥ 22.22.3, via
  `@nestjs/schematics` puis `@angular-devkit`. Forcer une ancienne version ne
  suffisait pas. Le build passe donc par `tsc` et le mode dev par `tsc-watch`.
  On perd seulement le générateur `nest generate`.
- **Tests Jest en mode ESM** : NestJS 12 est publié uniquement en ESM. L'API
  fonctionne en CommonJS, parce que Node 22 sait charger de l'ESM depuis du
  CommonJS. Jest, en revanche, ne le sait qu'à partir de Node 24.9. Les tests
  sont donc exécutés en ESM :
  - lancement avec `--experimental-vm-modules` ;
  - configuration dans `jest.base.cjs` et `tsconfig.jest.json` ;
  - `import { jest } from '@jest/globals'` dans les tests.

  Le jour où Node passe à 24, ces deux contournements peuvent être retirés.

- **`prisma.config.ts` lit `process.env.DATABASE_URL`** au lieu de
  `env('DATABASE_URL')`. Sinon, `pnpm install` échouait sur un clone neuf ou en
  CI : `prisma generate` tourne au `postinstall` et n'a pas besoin de la base.
- **pnpm `allowBuilds`** :
  - `prisma` et `@prisma/engines` sont autorisés : ils téléchargent le moteur
    de migrations ;
  - `@scarf/scarf`, la télémétrie de swagger-ui, est refusé.

### Fichiers créés ou modifiés

```
apps/api/package.json, README.md, .env.example (créés / remplacés)
apps/api/tsconfig.json, tsconfig.build.json, tsconfig.jest.json
apps/api/jest.base.cjs, jest.config.cjs, jest.e2e.config.cjs
apps/api/prisma.config.ts
apps/api/prisma/schema.prisma
apps/api/prisma/migrations/migration_lock.toml
apps/api/prisma/migrations/0_init/migration.sql
apps/api/src/main.ts, setup-app.ts, app.module.ts
apps/api/src/config/env.schema.ts, env.schema.test.ts
apps/api/src/prisma/prisma.module.ts, prisma.service.ts
apps/api/src/health/health.module.ts, health.controller.ts,
                    health.controller.test.ts, postgis.health.ts
apps/api/test/health.e2e-test.ts
packages/shared/src/health.ts (créé), index.ts (modifié)
package.json (scripts build:shared, dev:api, test:e2e)
pnpm-workspace.yaml (allowBuilds), pnpm-lock.yaml
eslint.config.mjs (décorateurs NestJS, fichiers .cjs, code généré ignoré)
.gitignore, .prettierignore (client Prisma généré)
.env.example (DATABASE_URL déplacée vers apps/api)
CLAUDE.md, README.md, JOURNAL.md
```

Fichier local non versionné : `apps/api/.env`.

### Commandes pour lancer et tester

```bash
pnpm install
pnpm db:up
pnpm --filter @buslive/api prisma:deploy
pnpm dev:api
curl http://localhost:3000/api/v1/health
curl http://localhost:3000/api/v1/health/ready
pnpm lint && pnpm typecheck && pnpm test && pnpm test:e2e && pnpm build
```

Résultats obtenus :

- lint, format, typecheck et build sans erreur ;
- tests unitaires : 7 dans shared et 7 dans l'API ; tests e2e : 4 sur la vraie
  base ;
- `/health` répond 200 et `/health/ready` répond 200 avec PostGIS 3.5.2 ;
- base arrêtée : `/ready` répond 503 pendant que `/health` reste à 200, puis
  `/ready` revient à 200 au redémarrage de la base, sans relancer l'API.

### À configurer soi-même

- Si tu changes le mot de passe dans `.env`, change-le aussi dans `DATABASE_URL`
  de `apps/api/.env`. Les caractères spéciaux doivent y être encodés (`@` →
  `%40`).
- Ignorer la notification « Update available 7.10.1 -> 8.0.0-rc » de Prisma.
- Recommandé : passer à Node 24 LTS (≥ 24.9) pour retirer les deux
  contournements ci-dessus.

### Message de commit proposé

```
feat(api): socle NestJS, Prisma 7 et routes de santé

- NestJS 12 : préfixe /api/v1, helmet, CORS, arrêt propre, Swagger (/api/docs)
- validation des variables d'environnement avec zod
- Prisma 7 (adapter pg) et migration initiale des extensions PostGIS
- /health (liveness) et /health/ready (PostgreSQL + PostGIS, 503 si panne)
- tests unitaires et e2e (Jest en mode ESM)
```

---

## Phase 2 — Authentification (17/10/2026)

### Ce qui a été fait et pourquoi

- **Identifiant : email + mot de passe**, comme tu l'as choisi. La colonne
  `phone` (+216, unique, facultative) et le schéma `TunisianPhoneSchema` sont
  prêts pour une future connexion par SMS.
- **Mots de passe hachés avec argon2id** (`@node-rs/argon2`, paramètres OWASP :
  19 Mio, 2 itérations). Le paquet fournit des binaires précompilés : aucun
  script d'installation à autoriser.
- **Deux jetons** :
  - un access token JWT HS256 de 15 min, avec émetteur et destinataire
    vérifiés, et seul l'algorithme HS256 accepté ;
  - un refresh token opaque de 256 bits valable 30 jours, dont **seule
    l'empreinte SHA-256** est stockée.
- **Rotation avec détection de réutilisation** : chaque `/auth/refresh`
  remplace le jeton. Si un ancien jeton revient, toute la « famille » (la
  session) est révoquée. Une mise à jour conditionnelle garantit qu'une seule
  requête peut utiliser un jeton donné, même si deux arrivent en même temps.
- **Sécurisé par défaut** : `JwtAuthGuard` est global, et `@Public()` ouvre
  explicitement une route. `@MinRole()`, avec la hiérarchie
  USER < MODERATOR < ADMIN, est prêt pour la modération.
- **Routes** : `register`, `login`, `refresh`, `logout` et `me` sous
  `/api/v1/auth`.
  - Même message pour un email inconnu et pour un mauvais mot de passe, avec un
    temps de réponse constant (hachage factice).
  - Un champ `role` envoyé par le client est ignoré.
  - Un email déjà pris renvoie 409.
- **Validation avec zod** : les schémas de `@buslive/shared` (`RegisterSchema`,
  `LoginSchema`, `AuthResponseSchema`…) serviront aussi à l'app mobile. Côté
  API :
  - `ZodValidationPipe` renvoie 400 avec, pour chaque champ en erreur, son
    chemin, un code et un message ;
  - Swagger affiche les formats grâce à `z.toJSONSchema`, et le bouton
    « Authorize » permet d'utiliser un jeton.
- **Base de données** : tables `users` et `refresh_tokens` en snake_case. Les
  enums `Role` et `Locale` sont vérifiés par un test contre `@buslive/shared`.
- **Tests e2e sur une base séparée `buslive_test`**, créée et migrée
  automatiquement. Le vidage des tables refuse toute base qui ne finit pas par
  `_test`.

### Écarts par rapport au plan

- **Limitation des tentatives : guard maison au lieu de `@nestjs/throttler`.**
  `@nestjs/throttler` est publié en CommonJS et charge NestJS 12 (ESM). Il
  fonctionne à l'exécution, mais Jest ne peut pas le charger sous Node 22.19.
  Tu as choisi de garder Node 22.19, donc j'ai écrit `@RateLimit()` :
  - fenêtre fixe en mémoire, par route et par IP ;
  - réponse 429 avec l'en-tête `Retry-After` ;
  - nettoyage automatique des compteurs expirés ;
  - 6 tests unitaires et 1 test e2e.

  Les variables s'appellent `RATE_LIMIT_MAX` et `RATE_LIMIT_WINDOW_SECONDS`.

- **Décorateur `@MinRole()`** au lieu de `@Roles()` : le nom dit clairement
  « au moins ce rôle ».
- **Ajouts trouvés en testant** :
  - Prisma 7 ne régénère plus le client après `migrate dev`. Le script
    `prisma:migrate` enchaîne donc `generate` ;
  - un nom mal encodé (caractère `U+FFFD`, par exemple envoyé par `curl` sous
    Windows) est refusé, plutôt qu'enregistré abîmé. L'UTF-8, y compris
    l'arabe, a été vérifié de bout en bout jusqu'à la base.

### Fichiers créés ou modifiés

```
packages/shared/src/auth.ts, auth.test.ts, user.ts, user.test.ts (créés)
packages/shared/src/index.ts (modifié)
apps/api/prisma/schema.prisma (User, RefreshToken, enums Role et Locale)
apps/api/prisma/migrations/20261017205443_auth/migration.sql
apps/api/src/auth/auth.module.ts, auth.controller.ts, auth.service.ts, auth.types.ts
apps/api/src/auth/password.service.ts (+ test), refresh-token.service.ts
apps/api/src/auth/decorators/public.decorator.ts, min-role.decorator.ts,
                              current-user.decorator.ts
apps/api/src/auth/guards/jwt-auth.guard.ts (+ test), roles.guard.ts (+ test)
apps/api/src/users/users.module.ts, users.service.ts, enums-sync.test.ts
apps/api/src/common/zod-validation.pipe.ts (+ test), zod-openapi.ts
apps/api/src/common/rate-limit/rate-limit.decorator.ts, rate-limit.guard.ts (+ test),
                               rate-limit.store.ts, rate-limit.module.ts
apps/api/src/config/env.schema.ts (+ test) : JWT_*, REFRESH_TOKEN_TTL_DAYS, RATE_LIMIT_*
apps/api/src/app.module.ts, setup-app.ts (Swagger bearer), health/health.controller.ts (@Public)
apps/api/test/test-env.cjs, global-setup.cjs, setup-env.cjs, utils.ts (créés)
apps/api/test/auth.e2e-test.ts (créé), health.e2e-test.ts (modifié)
apps/api/jest.e2e.config.cjs, package.json, .env.example, README.md
pnpm-lock.yaml, CLAUDE.md, docs/ARCHITECTURE.md, JOURNAL.md
```

Fichier local non versionné : `apps/api/.env` (secret JWT aléatoire de 64
caractères ajouté).

### Commandes pour lancer et tester

```bash
pnpm db:up
pnpm --filter @buslive/api prisma:deploy
pnpm dev:api                       # puis http://localhost:3000/api/docs
pnpm lint && pnpm typecheck && pnpm test && pnpm test:e2e && pnpm build
```

Résultats obtenus :

- lint, format, typecheck et build sans erreur ;
- tests unitaires : 25 dans shared et 36 dans l'API ; tests e2e : 22 sur la
  base `buslive_test` ;
- essai manuel avec `curl` : inscription 201, `/me` 401 sans jeton puis 200
  avec, et login refusé 5 fois (401) puis bloqué (429) ;
- Swagger affiche les 7 routes, avec le schéma de sécurité « bearer ».

### À configurer soi-même

- **En production** : générer un `JWT_ACCESS_SECRET` propre à chaque
  environnement, avec la commande indiquée dans `apps/api/.env.example`. L'API
  refuse de démarrer en production avec la valeur d'exemple.
- **Si un ancien `.env` contient encore `AUTH_THROTTLE_*`** : ces variables
  sont renommées `RATE_LIMIT_MAX` et `RATE_LIMIT_WINDOW_SECONDS` (j'ai déjà
  mis à jour ton `apps/api/.env`).
- **Pour le mobile (phase 4)** : stocker le refresh token dans
  `expo-secure-store`, et ne lancer qu'un seul `/auth/refresh` à la fois.

### Message de commit proposé

```
feat(auth): inscription, connexion et jetons JWT avec rotation

- comptes email + mot de passe (argon2id), rôles USER/MODERATOR/ADMIN
- access token JWT 15 min + refresh token opaque 30 j (empreinte SHA-256)
- rotation des refresh tokens avec révocation de session en cas de réutilisation
- guard global (@Public, @MinRole, @CurrentUser) et limitation des tentatives (@RateLimit)
- schémas zod partagés, validation des requêtes et documentation Swagger
- tests e2e sur une base de test séparée créée automatiquement
```

---

## Phase 3 — Modèle de données du réseau (18/10/2026)

### Ce qui a été fait et pourquoi

- **Modèle inspiré de GTFS**, le format standard des réseaux de transport, en
  plus simple. Les tables : `governorates`, `localities`, `operators`, `lines`,
  `line_directions` (aller/retour, avec le tracé), `stops`, `line_stops`
  (arrêts dans l'ordre et temps de trajet), `service_calendars` et
  `departures`. Le modèle reste familier, et on pourra importer des données
  GTFS plus tard.
- **Horaires : seulement les départs du terminus**, en minutes depuis minuit.
  L'heure à chaque arrêt vaut le départ plus `minutesFromStart`. Il y a donc
  beaucoup moins de données à saisir et à vérifier.
- **Calendriers** avec des jours, une période et une priorité. Le Ramadan
  (priorité 10) remplace les horaires normaux pour les lignes qui en ont, et
  les autres lignes gardent leurs horaires habituels.
- **PostGIS** :
  - `stops.location` est calculé automatiquement par un trigger à partir de
    latitude et longitude, avec un index spatial GIST ;
  - `line_directions.shape` contient le tracé ;
  - des contraintes `CHECK` garantissent des coordonnées plausibles.
- **Statuts** `PENDING` / `ACTIVE` / `REJECTED` / `ARCHIVED` et
  `proposedById` sur les lignes et les arrêts, déjà prêts pour les propositions
  des utilisateurs. L'API ne montre que les éléments `ACTIVE` d'un gouvernorat
  actif.
- **Calculs d'horaires dans `@buslive/shared/schedule.ts`** (`departuresForDate`,
  `passingMinutes`, `isCalendarActiveOn`…) : l'API et le mobile, hors ligne,
  feront exactement le même calcul.
- **Routes publiques** : `GET /governorates`, `/lines?governorate=`,
  `/lines/:id` et `/stops/:id`. Leurs schémas zod sont partagés et documentés
  dans Swagger, y compris les réponses. Le détail d'une ligne, environ 7,5 Ko,
  suffit pour calculer les horaires de n'importe quel jour.
- **Seed idempotent** (`db:seed`) :
  - les 24 gouvernorats sont des **données réelles**, et seul Mahdia est
    activé ;
  - le réseau de démonstration contient 4 localités, 14 arrêts, 4 lignes,
    4 calendriers et 372 départs ;
  - les **lignes et les horaires sont inventés**, et les coordonnées sont
    approximatives : tout est marqué « données de test » ;
  - en production, seuls les gouvernorats sont insérés.

### Écarts et problèmes rencontrés

- **Colonne générée remplacée par un trigger.** Comme prévu dans le plan, j'ai
  vérifié comment Prisma réagit à une colonne générée : il prend son expression
  pour une valeur par défaut, et voudrait la supprimer à chaque migration. Pour
  éviter un `prisma migrate reset` (que Prisma refuse sans ton accord
  explicite), j'ai laissé la migration `network` intacte et ajouté une
  migration corrective, `stops_location_trigger`. Celle-ci transforme la
  colonne en colonne normale (`DROP EXPRESSION`, sans perte de données) et
  crée le trigger. Résultat : `migrate diff` est vide, et Prisma ne voit plus
  aucun écart.
- **`prisma migrate dev` bloqué**, lancé hors d'un terminal interactif : il
  attendait un nom de migration et gardait un verrou sur la base. Le processus
  a été arrêté. La règle est notée dans CLAUDE.md : `--create-only`, puis
  `migrate deploy`.
- **Routes « arrêts proches » et « prochains bus »** : prévues en phase 5,
  comme annoncé. La requête PostGIS `ST_DWithin` est déjà testée en e2e.

### Fichiers créés ou modifiés

```
apps/api/prisma/schema.prisma (modèles du réseau + relations User)
apps/api/prisma/migrations/20261018121216_network/migration.sql
apps/api/prisma/migrations/20261018122044_stops_location_trigger/migration.sql
apps/api/prisma/seed/index.ts, seed.ts, types.ts
apps/api/prisma/seed/data/governorates.ts, mahdia-demo.ts
apps/api/prisma.config.ts (commande de seed), package.json (db:seed, tsx), tsconfig.json
apps/api/src/network/network.module.ts, network.controller.ts, network.service.ts, network.mapper.ts
apps/api/src/common/zod-openapi.ts (réponses Swagger), src/app.module.ts
apps/api/test/network.e2e-test.ts (créé), test/utils.ts (TRUNCATE étendu)
packages/shared/src/network.ts, schedule.ts, schedule.test.ts (créés), index.ts
apps/api/README.md, README.md, CLAUDE.md, docs/ARCHITECTURE.md, JOURNAL.md, pnpm-lock.yaml
```

### Commandes pour lancer et tester

```bash
pnpm db:up
pnpm --filter @buslive/api prisma:deploy
pnpm --filter @buslive/api db:seed
pnpm dev:api        # http://localhost:3000/api/docs → section « Réseau »
pnpm lint && pnpm typecheck && pnpm test && pnpm test:e2e && pnpm build
```

Résultats obtenus :

- lint, format, typecheck et build sans erreur ;
- tests unitaires : 42 dans shared et 36 dans l'API ; tests e2e : 39 ;
- seed lancé deux fois : comptes identiques, 14 arrêts tous avec leur point
  PostGIS, 8 sens tous avec leur tracé ;
- distance Mahdia–Ksour Essef calculée par PostGIS : environ 11 km ;
- calcul hors ligne avec le seul détail de la ligne 10 : 9 passages un lundi,
  3 un dimanche et 5 pendant le Ramadan ;
- écart schéma ↔ base : « empty migration ».

### À configurer soi-même

- Ta base de développement contient maintenant les gouvernorats et le réseau de
  démonstration (seed lancé).
- **Remplacer les données de test** dès que tu as les vraies lignes et les vrais
  horaires : modifier `apps/api/prisma/seed/data/mahdia-demo.ts`, puis relancer
  `db:seed`. Vérifier aussi les coordonnées des arrêts sur place.
- Les dates du Ramadan 2027 sont approximatives : à ajuster le moment venu.

### Message de commit proposé

```
feat(network): modèle du réseau, horaires et données de démonstration

- gouvernorats (24, activables), localités, opérateurs, lignes, sens, arrêts
- arrêts géolocalisés avec PostGIS (point calculé par trigger, index GIST)
- horaires par départ du terminus + calendriers (semaine, samedi, Ramadan…)
- calculs d'horaires partagés API / mobile (hors ligne) dans @buslive/shared
- routes publiques /governorates, /lines, /lines/:id, /stops/:id
- seed idempotent : 24 gouvernorats réels + réseau de démonstration Mahdia / Ksour Essef
```

---

## Phase 4 — Squelette de l'app mobile (18/10/2026)

### Ce qui a été fait et pourquoi

- **Expo SDK 58** (React Native 0.88, React 19.3), compatible avec Node 22.19,
  avec **expo-router**. Je suis parti du modèle vide : seules les images ont
  été reprises, il n'y a donc aucun écran d'exemple à nettoyer. Les modules
  natifs ont été installés avec `npx expo install`, qui choisit les versions
  du SDK.
  - **pnpm** : les `node_modules` isolés fonctionnent avec Metro. Pas besoin du
    mode `hoisted`.
- **Navigation** : barre Carte · Lignes · [Signaler] · Alertes · Profil. Le
  bouton central Signaler est un cercle jaune surélevé. En arabe, l'ordre des
  onglets s'inverse tout seul. La connexion et l'inscription s'ouvrent en
  fenêtres modales.
- **Thème** : jetons de couleur tirés de ta maquette, en clair et en sombre.
  - Le mode suit le téléphone par défaut, et peut être choisi dans Profil.
  - **Un test vérifie le contraste WCAG AA** (≥ 4,5:1) de chaque couleur de
    texte sur chaque fond, dans les deux thèmes. Les statuts sont éclaircis en
    mode sombre.
  - La couleur du texte sur la pastille d'une ligne (blanc ou bleu nuit) est
    choisie automatiquement selon le contraste.
- **Police Readex Pro**, importée graisse par graisse : seules les 4 graisses
  utilisées sont embarquées, soit environ 200 Ko de moins.
- **Langues** : i18next, avec la langue détectée sur le téléphone ou choisie
  dans Profil.
  - Les clés de traduction sont typées : une clé mal écrite est une erreur
    TypeScript.
  - **Un test garantit que `fr.json` et `ar.json` ont les mêmes clés et les
    mêmes variables**.
  - **RTL natif** (`I18nManager`). Changer de sens d'écriture redémarre l'app
    (`reloadAppAsync` d'`expo`, ce qui rend `expo-updates` inutile), avec un
    garde-fou contre les boucles de redémarrage.
- **Connexion à l'API** :
  - chaque réponse est validée avec les schémas zod partagés ;
  - délai maximal de 15 s par requête ;
  - erreurs typées (`ApiError`, `NetworkError`, `InvalidResponseError`) ;
  - TanStack Query gère le cache et le rechargement.
- **Onglet Lignes avec de vraies données** (`GET /lines`) :
  - tirer vers le bas pour recharger ;
  - états chargement, erreur avec « Réessayer », et liste vide ;
  - noms affichés en français ou en arabe.
- **Connexion et inscription** (ton choix) :
  - formulaires validés avec les schémas partagés, et messages d'erreur
    traduits (champ et code zod → clé de traduction) ;
  - refresh token dans **expo-secure-store**, access token en mémoire ;
  - **une seule requête `/auth/refresh` à la fois** (testé avec 3 requêtes
    simultanées) ;
  - déconnexion automatique si la session est révoquée ;
  - profil mis en cache pour l'affichage hors ligne.
- **Composants réutilisables** : `AppText`, `Button`, `Card`, `TextField`
  (aligné en RTL), `EmptyState`, `LineBadge`, `LineRow`, `SegmentedControl` et
  `ReportTabButton`. Les zones tactiles font au moins 48 px, avec des libellés
  d'accessibilité.
- **ESLint** : règles React Hooks pour l'app mobile, avec un fichier
  volontairement fautif pour vérifier qu'elles s'appliquent.

### Problèmes rencontrés et corrections

- **Un caractère `U+FFFD` stocké tel quel** dans `@buslive/shared` (phase 2) au
  lieu de sa forme échappée. Remplacé par une constante
  `REPLACEMENT_CHARACTER = String.fromCharCode(0xfffd)`, plus lisible. J'ai
  vérifié qu'aucun autre fichier n'en contient.
- **Testing Library 14** : `render` est devenu asynchrone, il faut l'attendre
  (`await render(…)`).
- **Expo 58 refuse `REACT_NATIVE_PACKAGER_HOSTNAME` dans `.env`** : la
  configuration locale de l'app est donc dans `apps/mobile/.env.local`.
- **Ton PC a des cartes réseau VMware et WSL** : Expo aurait pu annoncer une
  adresse injoignable. L'adresse Wi-Fi est forcée, et j'ai vérifié que le
  manifeste annonce bien `10.35.111.93`.
- **Expo réécrit `tsconfig.json#include`** au démarrage : j'ai gardé sa
  version.

### Fichiers créés ou modifiés

```
apps/mobile/package.json, app.json, tsconfig.json, .env.example, README.md
apps/mobile/jest.config.cjs, jest.setup.cjs
apps/mobile/assets/ (icônes et écran de démarrage provisoires d'Expo)
apps/mobile/app/_layout.tsx, (tabs)/_layout.tsx, (tabs)/index.tsx, (tabs)/lines.tsx,
               (tabs)/report.tsx, (tabs)/alerts.tsx, (tabs)/profile.tsx,
               auth/login.tsx, auth/register.tsx
apps/mobile/src/api/http.ts, client.ts, errors.ts, auth.ts, network.ts, queryClient.ts,
                    client.test.ts
apps/mobile/src/auth/session.ts, tokenStorage.ts, AuthProvider.tsx, errorMessages.ts,
                     errorMessages.test.ts
apps/mobile/src/components/AppText.tsx, Button.tsx, Card.tsx, TextField.tsx, EmptyState.tsx,
                           LineBadge.tsx, LineRow.tsx (+ test), SegmentedControl.tsx,
                           ReportTabButton.tsx, Screen.tsx
apps/mobile/src/i18n/index.ts, direction.ts, localized.ts, i18next.d.ts, locales.test.ts,
                     locales/fr.json, locales/ar.json
apps/mobile/src/storage/preferences.ts
apps/mobile/src/theme/tokens.ts, contrast.ts (+ test), ThemeProvider.tsx
packages/shared/src/auth.ts (constantes DISPLAY_NAME_*, REPLACEMENT_CHARACTER), auth.test.ts
eslint.config.mjs (React Hooks), package.json (dev:mobile, eslint-plugin-react-hooks)
.gitignore, .prettierignore, pnpm-lock.yaml
README.md, CLAUDE.md, docs/ARCHITECTURE.md, JOURNAL.md
```

Fichier local non versionné : `apps/mobile/.env.local` (adresse Wi-Fi
`10.35.111.93`).

### Commandes pour lancer et tester

```bash
pnpm db:up
pnpm dev:api        # terminal 1
pnpm dev:mobile     # terminal 2 → scanner le QR code avec Expo Go
pnpm lint && pnpm typecheck && pnpm test && pnpm test:e2e
```

Résultats obtenus :

- lint, format et typecheck (shared, API, mobile) sans erreur ;
- tests unitaires : 42 dans shared, 36 dans l'API et **43 dans le mobile** ;
  tests e2e : 39 ;
- `expo-doctor` : 20 vérifications sur 20 réussies ;
- bundle Android construit avec `expo export` (4,9 Mo), et l'URL de l'API y est
  bien intégrée ;
- serveur Expo démarré : le manifeste annonce l'adresse Wi-Fi ;
- l'API répond sur `http://10.35.111.93:3000`, avec ses 4 lignes.

**Pas encore testé sur un vrai téléphone** : c'est à toi de faire ce premier
essai avec Expo Go, après la configuration du pare-feu ci-dessous.

### À configurer soi-même

- **Pare-feu Windows** : aucune règle n'autorise les connexions entrantes, et
  ton Wi-Fi est classé « Public ». Dans PowerShell **en administrateur** :

  ```powershell
  New-NetFirewallRule -DisplayName "BusLive API (3000)" -Direction Inbound -Protocol TCP -LocalPort 3000 -Action Allow -Profile Private
  New-NetFirewallRule -DisplayName "BusLive Expo (8081)" -Direction Inbound -Protocol TCP -LocalPort 8081 -Action Allow -Profile Private
  ```

  Ensuite, passe le Wi-Fi en « Privé », mais **seulement si c'est un réseau
  de confiance**. Sur un réseau d'université ou d'entreprise (ton adresse
  `10.35.x.x` le laisse penser), les appareils sont souvent isolés entre eux :
  utilise plutôt le point d'accès du téléphone, et mets à jour l'IP dans
  `apps/mobile/.env.local`.

- **Expo Go** : l'installer depuis le Play Store, en version compatible avec le
  SDK 58.
- **Relire les textes arabes** (`apps/mobile/src/i18n/locales/ar.json`) avec une
  personne arabophone.
- **Avant la publication** : une vraie icône et un vrai écran de démarrage
  (ceux d'Expo sont provisoires), et vérifier l'identifiant `tn.buslive.app`.

### Message de commit proposé

```
feat(mobile): squelette de l'app Expo (navigation, thème, fr/ar RTL, connexion)

- Expo SDK 58 + expo-router : barre Carte · Lignes · Signaler · Alertes · Profil
- thème clair/sombre d'après la maquette (contrastes AA testés), police Readex Pro
- i18n français / arabe avec RTL natif et redémarrage au changement de sens
- client API validé par les schémas zod partagés, liste des lignes depuis l'API
- connexion / inscription, jetons dans expo-secure-store, rafraîchissement unique
```

---

## Phase 5 — Écran Carte : arrêts proches et prochains bus (18/10/2026)

### Ce qui a été fait et pourquoi

**Partagé (`@buslive/shared`)**

- **`tunisClock()`** donne l'heure de Tunis (Intl, fuseau `Africa/Tunis`, avec un
  repli sur UTC+1 puisque la Tunisie n'a plus d'heure d'été). Les horaires ne
  dépendent jamais du fuseau du serveur ou du téléphone.
- **`upcomingPassages()`** calcule les prochains passages à un arrêt, tous sens
  confondus. Il gère le calendrier du jour (dont le Ramadan) et les bus après
  minuit, rattachés à la journée de la veille, et regarde jusqu'au lendemain.
  L'API et le mobile hors ligne utilisent cette même fonction.
- `distanceMeters()` (haversine), et les schémas `NearbyStop`, `StopPassage` et
  `StopDepartures`.

**API**

- **`GET /stops/nearby`** :
  - PostGIS filtre les arrêts dans le rayon (`ST_DWithin`) et les trie par
    distance (`<->`), avec l'index GIST ;
  - rayon ≤ 3 km et au plus 50 résultats ;
  - **la position n'est ni stockée ni journalisée**.
- **`GET /stops/:id/departures`** : prochains passages sur 24 h, renvoyés en
  **heures absolues** (journée de service + minutes). L'app calcule le compte à
  rebours elle-même, qui reste donc juste depuis le cache hors ligne. Le champ
  `live: null` est réservé à la phase 6.
- Nouveau `StopsService`, et filtres de visibilité regroupés dans
  `network.filters.ts`.

**Mobile**

- **Écran Carte** :
  - Google Maps (react-native-maps), avec un style sombre en mode sombre ;
  - position avec la permission « pendant l'utilisation » seulement ;
  - si la permission est refusée, la carte se centre sur Mahdia ;
  - marqueurs jaunes pour les arrêts, liste des arrêts proches (distance et
    lignes), et bouton « Rechercher dans cette zone » quand on déplace la
    carte ;
  - en touchant un arrêt : ses prochains passages, avec un compte à rebours
    mis à jour toutes les 30 s et un rechargement chaque minute.
- **Écran Détail d'une ligne** (ajouté à cette phase) :
  - accessible depuis l'onglet Lignes ;
  - choix du sens, tracé sur une petite carte, et arrêts dans l'ordre avec
    leur prochain passage ;
  - départs du jour, ceux déjà passés étant grisés ;
  - **tout est calculé sur le téléphone** à partir du détail de la ligne.
- **Hors ligne** :
  - cache TanStack Query sauvegardé 24 h dans AsyncStorage, limité aux lignes,
    aux arrêts proches et aux passages (rien de personnel) ;
  - bandeau « Hors ligne — horaires théoriques », grâce à NetInfo ;
  - les passages déjà passés sont retirés du cache affiché.
- Formatage traduit des distances (« 350 m », « 1,2 km » ; « 350 م »,
  « 1,2 كم ») et des heures (« dans 12 min », « à 14:30 », « demain à 06:30 »).

### Écarts par rapport au plan

- Aucun dans le périmètre. L'écran Détail d'une ligne a été ajouté, comme tu
  l'as validé. La recherche d'arrêt par nom reste à faire plus tard.
- **Améliorations trouvées en cours de route** :
  - le centre de recherche est **déduit** (choix manuel, sinon position, sinon
    Mahdia) au lieu d'être recopié dans un état par un `useEffect` ;
  - 999 m s'affiche « 1 km » plutôt que « 1000 m ».

### Fichiers créés ou modifiés

```
packages/shared/src/clock.ts, passages.ts, passages.test.ts (créés)
packages/shared/src/geo.ts (+ distanceMeters), geo.test.ts, network.ts (schémas), index.ts
apps/api/src/network/stops.service.ts, network.filters.ts (créés)
apps/api/src/network/network.controller.ts, network.service.ts, network.module.ts
apps/api/test/network.e2e-test.ts (11 tests ajoutés)
apps/mobile/app/(tabs)/index.tsx (carte), (tabs)/lines.tsx, lines/[id].tsx (créé), _layout.tsx
apps/mobile/src/api/network.ts, queryClient.ts (+ test)
apps/mobile/src/components/NearbyStopRow.tsx, PassageRow.tsx (+ test), StopPassagesPanel.tsx,
                           StopMarker.tsx, OfflineBanner.tsx (créés), LineBadge.tsx (taille)
apps/mobile/src/hooks/useServiceClock.ts, useUserLocation.ts, useIsOnline.ts (créés)
apps/mobile/src/time/format.ts (+ test), src/theme/mapStyle.ts (créés)
apps/mobile/src/i18n/locales/fr.json, ar.json
apps/mobile/app.json (plugin expo-location), package.json, jest.setup.cjs (NetInfo)
apps/api/README.md, apps/mobile/README.md, CLAUDE.md, docs/ARCHITECTURE.md, JOURNAL.md, pnpm-lock.yaml
```

### Commandes pour lancer et tester

```bash
pnpm db:up
pnpm dev:api        # terminal 1
pnpm dev:mobile     # terminal 2 → Expo Go → onglet Carte
pnpm lint && pnpm typecheck && pnpm test && pnpm test:e2e
```

Résultats obtenus :

- lint, format et typecheck sans erreur ;
- tests unitaires : 54 dans shared, 36 dans l'API et 63 dans le mobile ;
  tests e2e : 50 ;
- `expo-doctor` : 20 vérifications sur 20, et le bundle Android se construit
  (5,1 Mo) ;
- essai réel sur l'API (dimanche 18/10, 14:59 à Tunis) : à « Ksour Essef –
  Centre », la ligne 10 passe à 17:30 (vers Ksour Essef) et à 18:04 (vers
  Mahdia), et la ligne 11, sans service le dimanche, n'apparaît que lundi.
  C'est exact au regard des horaires de démonstration.

**Pas encore testé sur un vrai téléphone** : carte, permission de localisation,
mode hors ligne et RTL sont à vérifier sur ton Android.

### À configurer soi-même

- Comme en phase 4 : pare-feu (ports 3000 et 8081) et Expo Go, pour essayer
  sur le téléphone.
- **Pour une version publiée (phase 11)** : une clé Google « Maps SDK for
  Android », dans un projet Google Cloud. Elle n'est pas nécessaire dans Expo
  Go.
- **Pour tester le mode hors ligne** : ouvrir la carte et une ligne avec le
  réseau, passer en mode avion, puis rouvrir l'app.

### Message de commit proposé

```
feat(map): carte des arrêts proches, prochains passages et détail des lignes

- API : /stops/nearby (PostGIS ST_DWithin + tri par distance) et /stops/:id/departures
- calcul partagé des prochains passages (heure de Tunis, Ramadan, bus après minuit)
- écran Carte : position, arrêts proches, prochains passages avec compte à rebours
- écran Détail d'une ligne : tracé, arrêts et prochain passage, départs du jour
- cache hors ligne persistant (24 h) et bandeau « horaires théoriques »
```

---

## Phase 6 — « Je suis dans le bus » : partage en direct (18/10/2026)

### Ce qui a été fait et pourquoi

**Partagé (`@buslive/shared`)**

- **`route.ts`**, de la géométrie en pur TypeScript, rapide et testable :
  - `projectOnRoute` projette une position sur le tracé, en donnant sa distance
    au tracé et la distance parcourue ;
  - `progressMinutes` convertit cette distance en minutes depuis le terminus,
    par interpolation entre les arrêts ;
  - `etaMinutes` donne le temps d'arrivée à un arrêt.
- **`live.ts`** :
  - règles de validation (`LIVE_RULES`) ;
  - `isSpeedPlausible` ;
  - `groupIntoVehicles` : des passagers à moins de 150 m sur le même sens
    forment un seul bus, avec leur position moyenne ;
  - schémas des requêtes, des réponses et des messages Socket.io.

**API**

- **Partage en REST** : `POST /live/sessions`, `POST /live/sessions/:id/positions`
  (lots de 20 au plus) et `DELETE /live/sessions/:id`.
  - **Pourquoi REST ?** Une tâche d'arrière-plan Android envoie des lots de
    positions ; une requête HTTP y est bien plus fiable qu'un socket
    permanent.
- **Diffusion par Socket.io** : espace `/live`, `watch:line`, puis `vehicles`
  au plus toutes les 3 s par ligne (`LiveBroadcaster`). Il est public et
  anonyme.
- **Vérification de chaque position** :
  - âge ≤ 10 min et précision ≤ 100 m ;
  - position en Tunisie ;
  - ≥ 5 s depuis la précédente, et vitesse ≤ 120 km/h ;
  - **≤ 300 m du tracé de la ligne**.
- **Fin automatique** au terminus, après 10 min sans position, ou au bout de
  3 h. Un nouveau partage remplace le précédent.
- **Vie privée** : registre **en mémoire** (`LiveRegistry`), et en base
  (`live_sessions`) seulement la session et sa dernière position, **jamais le
  trajet**. Les bus diffusés ne contiennent aucune information sur les
  passagers. Les deux points sont vérifiés par des tests.
- **Arrivées en direct aux arrêts** : `liveArrivals` dans
  `/stops/:id/departures`.
- `ConfiguredIoAdapter` applique `CORS_ORIGINS` à Socket.io, et la passerelle
  est marquée `@Public()`.

**Mobile**

- **Écran « Je suis dans le bus »** (`app/share.tsx`) :
  - choix de la ligne et du sens ;
  - texte d'information affiché avant la demande de position en
    arrière-plan, **exigé par Google Play** ;
  - pendant le partage : nombre de passagers sur le bus, avertissement « loin
    du parcours » et bouton Arrêter ;
  - à la fin : message adapté (terminus, inactivité…).
- **Deux modes** (`ShareProvider`) :
  - **arrière-plan** (build EAS + permission « Toujours ») : la tâche
    `backgroundTask.ts` envoie les positions même app fermée, avec la
    notification permanente exigée par Android ;
  - **app ouverte** (Expo Go, ou permission refusée) : suivi de la position
    dans l'app, écran gardé allumé, et message clair.
- **Bus en direct** (Socket.io, `useLineVehicles`) :
  - sur la carte (couleur de la ligne, bordure verte), avec le bouton « Je suis
    dans le bus » ;
  - dans le détail d'une ligne : bus sur le tracé, « En direct · 4 min » à
    chaque arrêt, et bouton « Je suis dans ce bus » ;
  - dans le panneau d'un arrêt : arrivées en direct au-dessus des horaires.
  - Le direct est **masqué hors ligne et après 2 min sans position**.
- **EAS** : `eas.json` (profil `development` → APK) et `expo-dev-client`.

### Écarts par rapport au plan

- **`live: null` remplacé par une liste `liveArrivals`.** Associer un bus
  observé à un horaire théorique précis serait hasardeux ; deux listes
  séparées sont plus honnêtes et plus simples à afficher. Le cache hors ligne
  passe en version `v2`, puisque le format a changé.
- **Corrigé en cours de route** :
  - la première version du calcul « passagers sur le même bus » était fausse.
    Elle est remplacée par une liste `sessionIds` dans chaque groupe,
    interne à l'API et jamais diffusée ;
  - une variable inutile dans `eas.json` a été retirée (en build de
    développement, le JS vient de ton PC).

### Fichiers créés ou modifiés

```
packages/shared/src/route.ts, route.test.ts, live.ts, live.test.ts (créés)
packages/shared/src/network.ts (liveArrivals), index.ts
apps/api/prisma/schema.prisma (LiveSession), migrations/20261018143729_live_sessions/
apps/api/src/live/live.module.ts, live.controller.ts, live.service.ts, live.registry.ts,
                 live.broadcaster.ts, live.gateway.ts, route-cache.service.ts (créés)
apps/api/src/common/io-adapter.ts (créé), setup-app.ts, app.module.ts, config/env.schema.ts
apps/api/src/network/stops.service.ts, network.module.ts, users/enums-sync.test.ts
apps/api/test/live.e2e-test.ts (créé), network.e2e-test.ts, utils.ts, test-env.cjs
apps/api/package.json (websockets, socket.io), .env.example, README.md
apps/mobile/app/share.tsx (créé), (tabs)/index.tsx, lines/[id].tsx, _layout.tsx
apps/mobile/src/live/api.ts, backgroundTask.ts, environment.ts, positions.ts, ShareProvider.tsx,
                     sharingStore.ts, socket.ts, useLineVehicles.ts, live.test.ts (créés)
apps/mobile/src/components/BusMarker.tsx, LiveArrivalRow.tsx (créés), StopPassagesPanel.tsx,
                           PassageRow.test.tsx
apps/mobile/src/time/format.ts (+ formatEta), format.test.ts, i18n/locales/fr.json, ar.json
apps/mobile/app.json (localisation en arrière-plan), eas.json (créé), package.json
apps/mobile/README.md, CLAUDE.md, docs/ARCHITECTURE.md, JOURNAL.md, pnpm-lock.yaml
```

### Commandes pour lancer et tester

```bash
pnpm --filter @buslive/api prisma:deploy    # nouvelle table live_sessions
pnpm dev:api                                # terminal 1
pnpm dev:mobile                             # terminal 2 (Expo Go : partage app ouverte)
pnpm lint && pnpm typecheck && pnpm test && pnpm test:e2e
```

Résultats obtenus :

- lint, format et typecheck sans erreur ;
- tests unitaires : 66 dans shared, 39 dans l'API et 70 dans le mobile ;
  tests e2e : **69**, dont 19 sur le temps réel, avec un vrai client
  Socket.io. Ils ont été lancés deux fois de suite, sans instabilité ;
- `expo-doctor` : 20 vérifications sur 20, et le bundle Android se construit
  (5,2 Mo) ;
- permissions Android vérifiées : `ACCESS_BACKGROUND_LOCATION` et
  `FOREGROUND_SERVICE_LOCATION` sont bien présentes ;
- écart schéma ↔ base : « empty migration ».

**Pas encore testé sur un vrai téléphone**, en particulier l'arrière-plan, qui
demande le build EAS.

### À configurer soi-même

- **Build de développement EAS** (détail dans `apps/mobile/README.md`) :
  1. créer un compte sur expo.dev, puis `npm install -g eas-cli` ;
  2. **commiter** tes changements ;
  3. dans `apps/mobile` : `eas login`, `eas init`, puis
     `eas build --profile development --platform android` ;
  4. installer l'APK sur ton téléphone.

  `eas init` ajoutera un identifiant de projet dans `app.json` : c'est normal,
  à commiter. Si le premier build échoue (monorepo pnpm sur les serveurs
  EAS), envoie-moi le journal du build et je corrigerai.

- **Pour tester le direct** : deux téléphones (ou un téléphone et Swagger, pour
  envoyer des positions à la main), sur une ligne de démonstration, près du
  tracé. Avec les données inventées, il faut être physiquement près des
  arrêts de démonstration ; sinon tes positions seront refusées car « hors
  parcours ».
- **Avant la publication (phase 11)** :
  - retirer les permissions Android inutiles ajoutées par défaut
    (`READ/WRITE_EXTERNAL_STORAGE`, `SYSTEM_ALERT_WINDOW`) ;
  - remplir le formulaire Google Play de justification de la localisation en
    arrière-plan ;
  - passer le registre du direct sur Redis s'il y a plusieurs instances de
    l'API.

### Message de commit proposé

```
feat(live): partage « Je suis dans le bus » et bus en direct

- API : sessions de partage (REST), validation des positions (précision, vitesse, tracé)
- regroupement des passagers en bus, progression sur le parcours et temps d'arrivée
- diffusion temps réel par Socket.io (/live), sans donnée personnelle ni historique
- mobile : écran de partage, localisation en arrière-plan (build EAS) ou app ouverte
- bus en direct sur la carte, le détail d'une ligne et les arrêts (« En direct · 4 min »)
```

---

## Phase 7 — Signalements, score de confiance et statistiques (18/10/2026)

### Ce qui a été fait et pourquoi

**Règles (fonctions pures dans `@buslive/shared`, testées)**

- `TRUST_RULES` rassemble les règles chiffrées.
  - **Poids d'un avis** : 1 + score/50, entre 0,25 et 3 (`voteWeight`).
  - **Confirmé** quand le total « pour » (auteur compris) atteint 3 ;
    **démenti** quand le total « contre » dépasse le total « pour » de 2
    (`resolveReport`).
  - **Points** : +10 signalement confirmé, −15 démenti, +2 vote juste, −3 vote
    contredit, +2 partage mené à bien (3 par jour au plus). **Les erreurs
    coûtent plus qu'elles ne rapportent.**
- **Niveaux** : Nouveau, Fiable et Expert. **Durée de vie** selon le type
  (`reportLifetimeMinutes`), comptée à partir de l'horaire concerné quand il
  est connu.
- `computeLineStats` : aucun pourcentage sous 10 passages observés.

**API**

- **Base de données** (migration `reports_trust`) :
  - `reports`, `report_votes` et `trust_events` (l'historique des points) ;
  - `stop_passage_observations`, les passages réels observés, **anonymes** ;
  - `users.trust_score`.
- **`POST /reports`** :
  - contrôles selon le type : sens, arrêt desservi, horaire à −3 h / +2 h au
    plus, arrêt déplacé de moins de 1 km ;
  - **doublon = confirmation** de l'existant ;
  - 10 signalements par heure au plus ;
  - signalement caché si l'auteur a un score < −50 ;
  - **pas de texte libre**, et la position de l'auteur n'est **pas** gardée
    (seulement sa distance à l'arrêt).
- **`POST /reports/:id/votes`** :
  - pas de vote sur son propre signalement (403), un seul vote par
    utilisateur (409) ;
  - la décision et le versement des points se font **dans une transaction**,
    avec une mise à jour conditionnelle : les points ne sont versés qu'une
    fois ;
  - la ligne de l'utilisateur est verrouillée (`FOR UPDATE`) pendant le
    versement des points.
- **Preuves automatiques** : quand un bus en direct dépasse un arrêt, l'API
  enregistre un passage observé, rapproché de l'horaire le plus proche (avec
  le retard). Ce passage **dément les « pas venu »** et **confirme les « bus
  passé »** de cet arrêt (poids 3), y compris pour un signalement envoyé après
  le passage.
- **Événements internes** (`LiveEvents` : `stopPassed`, `sharingCompleted`) :
  le module des signalements écoute le temps réel, sans dépendance circulaire.
- **Les positions des passagers sont maintenant pondérées par leur score** dans
  la position du bus, comme annoncé en phase 6.
- **Lecture** : `GET /lines/:id/reports`, signalements inclus dans
  `/stops/:id/departures`, `GET /lines/:id/stats` (30 jours) et
  `GET /me/trust`.
- **Diffusion** : Socket.io `reports`, dans la room de la ligne.
- **Routes publiques avec identification facultative** : un jeton valide est lu
  sans jamais refuser l'accès, pour afficher « mon signalement » et « mon
  vote ».

**Mobile**

- **Onglet Signaler** :
  - 6 tuiles aux couleurs de statut, puis ligne, sens, arrêt, bus concerné et
    retard ;
  - choix par défaut **déduits** : le bus partagé, puis l'arrêt le plus
    proche ;
  - message différent quand le problème était déjà signalé (« ta confirmation
    a été ajoutée »).
- **Carte de signalement** avec « Je confirme » et « Ce n'est pas vrai »,
  affichée dans le panneau d'un arrêt et dans le détail d'une ligne (mise à
  jour en direct).
- **Carte Statistiques** dans le détail d'une ligne, et **carte Confiance**
  (niveau, score, poids, derniers points) dans le Profil.

### Écarts et problèmes rencontrés

- **Limite de débit par utilisateur connecté au lieu de par IP.** Les tests
  ont révélé un vrai défaut de conception : les opérateurs mobiles font
  partager une même adresse IP à de nombreux abonnés (CGNAT). Une limite par IP
  bloquerait des passagers innocents.
  - Le guard compte donc par utilisateur quand il est connecté, et par IP
    seulement sinon (connexion, inscription).
  - Il s'exécute maintenant **après** l'authentification (nouvel ordre des
    modules).
- **`departures.ts` séparé de `network.ts`** dans shared, pour éviter une
  dépendance circulaire avec les signalements. Les noms exportés restent les
  mêmes.
- **Règle du rendu pur** (React) : `Date.now()` n'est plus appelé pendant
  l'affichage ; le hook `useNow()` le remplace.
- **Couleur écrite en dur** retirée de l'écran de succès, et **précision GPS
  inventée** remplacée par la vraie (`useUserLocation`).
- **Une exécution des tests a bloqué plus de 10 minutes** : un socket resté
  ouvert après un test en échec empêchait Jest de s'arrêter. Les sockets sont
  maintenant fermés dans un `finally`, et les tests sont toujours lancés avec
  une limite de temps.
- **Une erreur passagère « base injoignable »** (P1001) s'est produite une
  fois. Le conteneur était sain, et elle ne s'est pas reproduite.

### Fichiers créés ou modifiés

```
packages/shared/src/trust.ts, trust.test.ts, stats.ts, departures.ts (créés)
packages/shared/src/reports.ts (schémas), network.ts (passages déplacés), live.ts (poids), index.ts
apps/api/prisma/schema.prisma, migrations/20261018171634_reports_trust/
apps/api/src/reports/reports.module.ts, reports.controller.ts, reports.service.ts,
                    reports.mapper.ts, trust.service.ts, observations.service.ts, stats.service.ts (créés)
apps/api/src/live/live.events.ts (créé), live.service.ts, live.registry.ts, live.broadcaster.ts,
                 route-cache.service.ts, live.module.ts
apps/api/src/auth/guards/jwt-auth.guard.ts (+ test), common/rate-limit/rate-limit.guard.ts (+ test)
apps/api/src/app.module.ts (ordre des modules), network/stops.service.ts, network.controller.ts,
             network.module.ts, users/enums-sync.test.ts
apps/api/test/reports.e2e-test.ts (créé), utils.ts
apps/mobile/app/(tabs)/report.tsx (réécrit), (tabs)/profile.tsx, lines/[id].tsx, _layout.tsx
apps/mobile/src/api/reports.ts, src/reports/reportForm.ts (+ test), reportVisuals.ts,
           useReportUpdates.ts, useVote.ts (créés), src/api/network.ts (clés)
apps/mobile/src/components/ReportCard.tsx (+ test), LineReportsSection.tsx, StatsCard.tsx,
                           TrustCard.tsx (créés), StopPassagesPanel.tsx
apps/mobile/src/hooks/useNow.ts (créé), useUserLocation.ts, src/live/socket.ts
apps/mobile/src/i18n/locales/fr.json, ar.json, jest.setup.cjs (icônes)
CLAUDE.md, docs/ARCHITECTURE.md, apps/api/README.md, apps/mobile/README.md, JOURNAL.md
```

### Commandes pour lancer et tester

```bash
pnpm --filter @buslive/api prisma:deploy    # nouvelles tables
pnpm dev:api && pnpm dev:mobile
pnpm lint && pnpm typecheck && pnpm test && pnpm test:e2e
```

Résultats obtenus :

- lint, format et typecheck sans erreur ;
- tests unitaires : 88 dans shared, 46 dans l'API et 81 dans le mobile ;
  tests e2e : **92**, dont 23 sur les signalements. On y trouve le parcours
  complet avec les points, le démenti par un expert, les doublons, la
  visibilité, la limite horaire, l'expiration, la diffusion Socket.io, et la
  **preuve automatique par un vrai partage de position** qui dément un faux
  « pas venu » ;
- `expo-doctor` : 20 vérifications sur 20, et le bundle Android se construit
  (5,3 Mo) ;
- écart schéma ↔ base : « empty migration ».

**Pas encore testé sur un vrai téléphone.**

### À configurer soi-même

- Rien de nouveau, à part appliquer la migration (`prisma:deploy`).
- **À décider plus tard** : les valeurs de `TRUST_RULES` (points, seuils,
  limites) sont des choix de départ raisonnables. Il faudra les ajuster selon
  l'usage réel (en phase 10, le tableau de bord aidera à les observer).
- **Relire les nouveaux textes arabes** (signalements, confiance,
  statistiques).

### Message de commit proposé

```
feat(reports): signalements, score de confiance et statistiques par ligne

- signalements (pas venu, passé, plein, retard, panne, arrêt déplacé) avec contrôles et doublons fusionnés
- votes pondérés par la confiance, décision automatique et points (historique)
- preuves automatiques : un bus en direct passé dément « pas venu », confirme « bus passé »
- passages observés anonymes et statistiques (ponctualité, retard moyen) sur 30 jours
- limitation des requêtes par utilisateur connecté (CGNAT) ; mobile : onglet Signaler, votes, confiance
```

## Phase 8 — Favoris, alertes et notifications push (18/10/2026)

Choix validés avant de commencer :

- envoi **par FCM directement** (firebase-admin), comme prévu au cahier des charges ;
- favoris **liés au compte** ;
- **pas de rappels** fondés sur les horaires théoriques, pour l'instant.

### Ce qui a été fait et pourquoi

**Règles et textes (fonctions pures dans `@buslive/shared`, testées)**

- `alerts.ts` :
  - `ALERT_RULES` : 10 alertes par compte ; délais de 5, 10 ou 15 min ; une seule
    notification « approche » toutes les 30 min ; perturbations prises en compte
    60 min avant le début de la plage ;
  - `isAlertActive` (jour et plage horaire, heure de Tunis) ;
  - `approachingEta` : même sens, bus pas encore passé, arrivée dans le délai ;
  - `incidentConcernsAlert` : un « pas venu », un retard ou une panne touchent
    tout le sens ; « bus passé » ne touche que son arrêt, « arrêt déplacé »
    l'arrêt dans les deux sens. « Plein » n'est pas notifié : c'est trop
    passager.
- `notifications.ts` : types, canaux Android, et **textes en français et en
  arabe écrits une seule fois** (`renderNotification`). L'API les envoie dans la
  langue du compte, et l'app les réutilise pour l'historique. `arabicCount`
  accorde le nom au nombre (دقيقتين, 5 دقائق, 15 دقيقة).
- `favorites.ts`, `UpdateProfileSchema`, et le champ `notifyReportOutcome` du
  profil.

**API**

- **Base** (migration `favorites_alerts_notifications`) :
  - `favorite_lines` et `favorite_stops` (la clé primaire empêche les doublons) ;
  - `alerts` ;
  - `push_devices` (jeton unique) ;
  - `notifications`, avec la contrainte unique `(user_id, dedupe_key)` ;
  - `users.notify_report_outcome` ;
  - deux contraintes CHECK écrites à la main (jours et plage horaire), en
    garde-fou côté base.
- **Routes `/me/…`** :
  - favoris : `PUT` et `DELETE`, **idempotents** ;
  - alertes : CRUD, en vérifiant que l'arrêt est bien desservi par le sens
    choisi ;
  - téléphones (enregistrement, retrait à la déconnexion) ;
  - historique, lecture, notification d'essai ;
  - `PATCH /me` : langue et préférence.
- **Moteur d'alertes** :
  - le module temps réel émet un nouvel événement interne, `vehiclesUpdated`,
    au rythme de la diffusion Socket.io ;
  - le module des signalements émet `reportResolved` **après** la transaction
    de décision ;
  - le moteur écoute les deux, sans dépendance circulaire.
- **Anti-spam, sûr même avec des déclenchements simultanés ou après un
  redémarrage** :
  - « bus qui approche » : une mise à jour conditionnelle de
    `alerts.last_approach_at` (30 min) ;
  - perturbations et résultats : la clé unique, qui garantit une seule
    notification par signalement et par personne. L'auteur et les votants ne
    reçoivent pas la perturbation : ils sont déjà au courant.
- **Envoi** : interface `PushSender`, choisie par `PUSH_PROVIDER` :
  - `log` (par défaut) : la notification s'affiche dans la console, **tout
    marche sans Firebase** ;
  - `fcm` : firebase-admin, chargé seulement à ce moment-là ;
  - `memory` : tests.

  Les jetons refusés par FCM sont supprimés. Un échec d'envoi ne fait jamais
  échouer l'action qui l'a déclenché.

- **Nettoyage** toutes les heures : historique au-delà de 30 jours, téléphones
  muets depuis 60 jours, 5 téléphones au plus par compte.

**Mobile**

- **Étoile « favori »** dans l'en-tête du détail d'une ligne et dans le panneau
  d'un arrêt. Elle change **immédiatement**, et revient en arrière si la requête
  échoue. Sans compte, elle mène à la connexion.
- **Onglet Lignes** : « Mes favoris » en tête (lignes, puis arrêts). Un arrêt
  favori s'ouvre sur la carte.
- **Onglet Alertes** (il était vide jusqu'ici) :
  - mes alertes, avec leur interrupteur ;
  - historique des notifications (non lues en évidence, « tout marquer comme
    lu ») ;
  - avertissement si les push ne peuvent pas arriver sur ce téléphone ;
  - place réservée aux alternatives de la phase 9.

  La pastille rouge de l'onglet donne le nombre de notifications non lues.

- **Formulaire d'alerte** (`alerts/edit`), ouvert par la cloche d'un arrêt ou par
  « Nouvelle alerte » :
  - choix de l'arrêt (favoris, puis arrêts proches), puis de la ligne et du
    sens (déduits s'il n'y en a qu'un) ;
  - délai, jours, et heures par quart d'heure avec « − » et « + » (sans
    nouvelle dépendance native) ;
  - logique en fonctions pures (`alertForm.ts`).
- **Profil → Notifications** :
  - état sur ce téléphone, avec « Autoriser » ou « Ouvrir les réglages » ;
  - essai ;
  - préférence « résultat de mes signalements ».
- **Notifications natives** (`src/notifications/`) :
  - `expo-notifications` est **chargé à la demande**, jamais dans Expo Go ;
  - trois canaux Android traduits ;
  - toucher une notification ouvre la ligne concernée ;
  - la permission est demandée à la **création de la première alerte**, pas au
    lancement ;
  - l'icône de notification est un bus blanc de 96×96 px, comme l'exige
    Android ;
  - `app.config.ts` ajoute `google-services.json` au build par une variable
    d'environnement.
- **Déconnexion** : le téléphone est retiré du compte (3 s au plus, hors ligne
  compris), et les favoris, alertes et notifications sont effacés du cache.

### Écarts et problèmes rencontrés

- **Destinations** : les données écrivent déjà « vers Ksour Essef ». Mes
  premiers textes auraient affiché « Bus 10 vers vers Ksour Essef ». Les textes
  reprennent maintenant la destination telle quelle (vu en préparant les tests
  e2e).
- **Expo Go** : importer `expo-notifications` y affiche un avertissement à chaque
  lancement, et la récupération du jeton y lève une erreur sur Android. D'où le
  chargement à la demande, et la détection `pushSupport()`.
- **Pluriels** : pas de suffixes i18next (`_one`, `_other`). L'arabe a six formes,
  et le test de parité des clés aurait cassé. J'ai choisi des formulations sans
  pluriel.
- **Avertissement `pg`** pendant les tests e2e (« client.query() when the client
  is already executing a query ») : il existait déjà en phase 6. Il vient de
  Prisma et n'a aucun effet avec `pg` 8 ; c'est noté dans CLAUDE.md pour une
  future mise à jour.
- **`expo-doctor`** a échoué deux fois sur un contrôle qui interroge l'API
  d'Expo (« fetch failed »), puis a validé ses 20 contrôles : c'était une coupure
  réseau passagère.
- Une commande d'écriture de documentation passée par le shell a mal interprété
  les accents graves ; la section a été réécrite avec l'outil d'édition. Ces
  messages d'erreur n'ont touché aucun fichier.

### Fichiers créés ou modifiés

```
packages/shared/src/alerts.ts, notifications.ts, favorites.ts (+ tests) (créés)
packages/shared/src/user.ts (préférence, PATCH /me), index.ts
apps/api/prisma/schema.prisma, migrations/20261018183418_favorites_alerts_notifications/
apps/api/src/favorites/ (créé) : favorites.module.ts, favorites.controller.ts, favorites.service.ts
apps/api/src/alerts/ (créé) : alerts.module.ts, alerts.controller.ts, alerts.service.ts
apps/api/src/notifications/ (créé) : notifications.module.ts, notifications.controller.ts,
     notifications.service.ts, alert-engine.service.ts,
     push/push-sender.ts, push.provider.ts, fcm-push-sender.ts, log-push-sender.ts,
     memory-push-sender.ts, push-senders.test.ts
apps/api/src/users/users.controller.ts (créé), users.service.ts, users.module.ts, enums-sync.test.ts
apps/api/src/reports/reports.events.ts (créé), reports.service.ts, reports.module.ts
apps/api/src/live/live.events.ts, live.broadcaster.ts, live.registry.ts
apps/api/src/network/network.mapper.ts (toLineSummary), network.service.ts
apps/api/src/config/env.schema.ts (+ test), app.module.ts, .env.example, package.json
apps/api/test/notifications.e2e-test.ts (créé), utils.ts, test-env.cjs
apps/mobile/app/alerts/edit.tsx (créé), (tabs)/alerts.tsx (réécrit), (tabs)/_layout.tsx,
     (tabs)/lines.tsx, (tabs)/index.tsx, (tabs)/profile.tsx, lines/[id].tsx, _layout.tsx
apps/mobile/src/notifications/push.ts, PushProvider.tsx (créés)
apps/mobile/src/favorites/favorites.ts (+ test), useFavorites.ts (créés)
apps/mobile/src/alerts/alertForm.ts (+ test), alertText.ts (créés)
apps/mobile/src/api/me.ts (créé), network.ts, queryClient.ts (+ test), http.ts, client.test.ts
apps/mobile/src/auth/AuthProvider.tsx, session.ts
apps/mobile/src/components/AlertRow.tsx, NotificationRow.tsx, NotificationsCard.tsx,
     FavoriteButton.tsx, IconButton.tsx, ChoiceChips.tsx, TimeStepper.tsx, ToggleRow.tsx,
     AlertsComponents.test.tsx (créés), StopPassagesPanel.tsx
apps/mobile/src/time/format.ts (+ test), i18n/locales/fr.json, ar.json
apps/mobile/app.json (plugin), app.config.ts (créé), assets/notification-icon.png (créé),
     eas.json (environnement EAS), .env.example, package.json
.gitignore (clés Firebase), pnpm-workspace.yaml, pnpm-lock.yaml
CLAUDE.md, README.md, docs/ARCHITECTURE.md, apps/api/README.md, apps/mobile/README.md, JOURNAL.md
```

### Commandes pour lancer et tester

```bash
pnpm install
pnpm --filter @buslive/api prisma:deploy    # nouvelles tables
pnpm dev:api && pnpm dev:mobile
pnpm lint && pnpm typecheck && pnpm test && pnpm test:e2e
```

Résultats obtenus :

- lint, format et typecheck sans erreur ;
- tests unitaires : 107 dans shared, 53 dans l'API et 101 dans le mobile ;
- tests e2e : **109**, dont 17 nouveaux. Parmi eux :
  - un **vrai partage de position** à environ 10 min de l'arrêt déclenche **une
    seule** notification « bus qui approche », en arabe pour un compte en
    arabe ; rien pour un délai trop court ni pour l'autre sens ;
  - une panne confirmée prévient l'abonné et l'auteur (+10), mais pas les
    votants ;
  - la préférence « résultat de mes signalements » est respectée ;
  - un jeton refusé par FCM est supprimé ; les favoris sont idempotents ; les
    limites et les accès aux alertes des autres sont vérifiés ;
- `expo-doctor` : 20 vérifications sur 20 ; le bundle Android se construit
  (5,4 Mo) ;
- l'API compilée démarre avec `PUSH_PROVIDER=log`, et ses 11 nouvelles routes
  apparaissent dans Swagger ;
- écart schéma ↔ base : « empty migration ».

**Pas encore testé sur un vrai téléphone**, et aucun envoi réel par FCM : il
faut d'abord le projet Firebase.

### À configurer soi-même

1. **Appliquer la migration** : `pnpm --filter @buslive/api prisma:deploy`.
2. **Créer le projet Firebase**, puis une app Android `tn.buslive.app` ;
   télécharger `google-services.json` dans `apps/mobile/` (ignoré par git).
3. **Donner ce fichier à EAS** :
   `eas env:create --name GOOGLE_SERVICES_JSON --type file --value ./google-services.json --environment development --visibility secret`
   (dans `apps/mobile`, après `eas login` et `eas init` si ce n'est pas fait).
4. **Refaire le build de développement** (commiter d'abord) :
   `eas build --profile development --platform android`.
5. **Clé du compte de service** (Paramètres du projet → Comptes de service →
   Générer une nouvelle clé privée) dans
   `apps/api/secrets/firebase-service-account.json`. Ensuite, dans
   `apps/api/.env` : `PUSH_PROVIDER=fcm` et
   `GOOGLE_APPLICATION_CREDENTIALS=./secrets/firebase-service-account.json`.
   **Cette clé donne le droit d'envoyer des notifications à tous les
   utilisateurs : elle ne doit jamais être partagée ni versionnée.**
6. **Faire relire les nouveaux textes arabes** : notifications, alertes, jours,
   favoris.
7. **Plus tard** : les icônes de l'app sont encore celles du modèle Expo ;
   c'est à prévoir avant la publication (phase 11).

### Message de commit proposé

```
feat(alerts): favoris, alertes « mon trajet » et notifications push FCM

- favoris (lignes, arrêts) liés au compte, disponibles hors ligne
- alertes : bus en direct qui approche (5/10/15 min) et perturbations confirmées, par plage horaire
- moteur d'alertes sur les événements internes, anti-doublon en base, textes fr/ar partagés
- envoi FCM (firebase-admin) derrière PushSender ; mode console sans Firebase
- mobile : onglet Alertes, formulaire d'alerte, étoiles, notifications dans le Profil
```

## Phase 9 — Alternatives (louage, covoiturage) et « Partager mon trajet » (19/10/2026)

Choix validés avant de commencer :

- covoiturage par **demande puis acceptation**, les numéros n'étant échangés
  qu'après l'acceptation ;
- page de suivi **web, sans carte**, sans aucun service extérieur.

### Ce qui a été fait et pourquoi

**Règles et formats (`@buslive/shared`, testés)**

- `money.ts` : montants en **millimes** (entiers, pour éviter les erreurs
  d'arrondi), et `formatMillimes` → « 3,500 DT » ou « 3,500 د.ت ».
- `louage.ts` : stations, destinations, prix, horaires, `isStationOpen`.
- `rides.ts` :
  - `RIDE_RULES` : 6 places au plus, 100 DT au plus, départ entre 10 min et
    7 jours, 3 trajets en cours par conducteur, 10 demandes par jour, score de
    confiance minimal −50 ;
  - schémas, `seatsLeft` et `isRideOpen`.
- `trips.ts` : formats des liens de suivi, et `tripShareExpiry` (3 h au plus, ou
  15 min après la fin du partage).
- `notifications.ts` : 4 notifications de covoiturage (demande, acceptée,
  refusée, trajet annulé) dans un nouveau canal Android « rides ». En arabe, le
  trajet s'écrit « من … إلى … » : une flèche se lirait à l'envers.
- `PATCH /me` accepte maintenant le **téléphone** (format tunisien vérifié).

**API**

- **Base** (migration `alternatives_trip_shares`) :
  - `louage_stations`, avec une position PostGIS calculée par un trigger,
    comme pour les arrêts ;
  - `louage_routes`, `ride_offers`, `ride_requests` (une seule demande par
    passager et par trajet) et `ride_flags` ;
  - `trip_shares`, qui ne stocke que l'**empreinte** du jeton ;
  - des contraintes CHECK écrites à la main.
- **Seed** : 7 localités de destination, plus 2 stations de louage de
  démonstration (Mahdia et Ksour Essef). Les prix et horaires sont **inventés**,
  et signalés comme tels.
- **Louages** :
  - `GET /localities` ;
  - `GET /louage/stations/nearby`, par PostGIS, avec un filtre sur la
    destination (la destination demandée est listée en premier).
- **Covoiturage** (`/rides`, réservé aux comptes connectés) :
  - publier, chercher, voir le détail, annuler ;
  - demander des places, accepter, refuser, annuler sa demande ;
  - signaler une annonce.

  Points clés :
  - **les numéros ne sont visibles qu'après acceptation, et seulement entre le
    conducteur et ce passager**. Cette règle est appliquée en un seul endroit,
    `rides.mapper.ts` ;
  - l'acceptation se fait dans une transaction qui **verrouille** l'annonce
    (`FOR UPDATE`) : deux acceptations simultanées ne dépassent jamais le
    nombre de places (testé) ;
  - un refus est définitif pour ce trajet, et une demande annulée peut être
    refaite ;
  - les notifications passent par le système de la phase 8.

- **Partager mon trajet** :
  - `POST /trips` crée un lien pour **mon** partage en cours. Le jeton fait 24
    octets aléatoires, il n'est donné qu'une fois, et la base n'en garde que
    l'empreinte SHA-256 ;
  - `GET /trips/:token` est public, limité par adresse IP, et ne contient
    **aucune donnée personnelle** (ni nom, ni téléphone, ni positions) ;
  - le statut vaut « en direct », « position ancienne », « arrivé » ou
    « terminé ». L'arrivée est détectée par l'événement interne `stopPassed`,
    qui porte maintenant l'identifiant du partage ; il n'est jamais stocké avec
    les passages observés ;
  - la page **`/t/<jeton>`** est servie hors du préfixe `/api/v1`, pour un lien
    court. Elle est légère, en français ou en arabe selon le navigateur, avec un
    mode sombre et une mise à jour toutes les 10 s. Son script est un fichier
    séparé (la CSP de helmet interdit les scripts intégrés), et les données y
    sont insérées en `textContent` (pas d'injection possible).

**Mobile**

- **Écran Alternatives** :
  - destination à choisir, ou proposée depuis le détail d'une ligne (localité
    du terminus) ;
  - louages proches (ouvert ou fermé, distance, prix, durée) ;
  - covoiturages au départ de la localité la plus proche (**déduite** de la
    station de louage la plus proche, et modifiable) ;
  - « Mes covoiturages » et un rappel de prudence.

  Il s'ouvre depuis l'onglet Alertes, où la place était réservée depuis la
  phase 8, et depuis le détail d'une ligne.

- **Détail d'un trajet** :
  - côté passager : demander des places, voir l'état de la demande, puis
    « Appeler le … » une fois la demande acceptée ;
  - côté conducteur : accepter ou refuser les demandes, et annuler le trajet ;
  - « Signaler » avec 3 motifs, sans texte libre.
- **Proposer un trajet** : départ et arrivée, jour (7 jours), heure par quart
  d'heure, places, participation par 500 millimes. La logique est en
  fonctions pures (`rideForm.ts`), et les heures sont saisies en heure de
  Tunis.
- **Partager mon trajet** : une carte dans l'écran de partage. L'arrêt de
  descente est le terminus par défaut. La carte crée le lien, ouvre la feuille
  de partage du téléphone avec un message prêt à envoyer, liste les liens
  actifs et permet de les désactiver.
- **Profil → Téléphone** : même validation que l'API, et un message clair si le
  numéro est déjà pris.
- Les louages et les localités sont gardés hors ligne. Les données de
  covoiturage et les liens sont effacés à la déconnexion.

### Écarts et problèmes rencontrés

- **Le passage d'un arrêt ne disait pas quel partage était concerné.**
  `stopPassed` porte maintenant `sessionId`, pour détecter l'arrivée à l'arrêt
  de descente. J'ai vérifié que les passages observés ne copient que des
  champs choisis : ils restent anonymes.
- **La CSP de helmet bloque les scripts intégrés à une page** : le script de
  la page de suivi est servi à part, au lieu d'assouplir la sécurité.
- **Les arrêts ne connaissent que le code de leur localité**, pas son
  identifiant : l'écran Alternatives reçoit donc un code (`toCode`).
- **Erreurs de l'API en français** : en arabe, l'app affiche un message traduit
  (`rideErrorMessage`), avec un cas particulier pour le téléphone manquant.
- Une valeur attendue dans un test était fausse (23:30 + 1 h donne 00:30) ; le
  code était juste.

### Fichiers créés ou modifiés

```
packages/shared/src/money.ts, louage.ts, rides.ts, trips.ts, alternatives.test.ts (créés)
packages/shared/src/notifications.ts (covoiturage), user.ts (téléphone), index.ts
apps/api/prisma/schema.prisma, migrations/20261018200203_alternatives_trip_shares/
apps/api/prisma/seed/data/louage-demo.ts (créé), seed.ts, types.ts
apps/api/src/louage/ (créé) : louage.module.ts, louage.controller.ts, louage.service.ts
apps/api/src/rides/ (créé) : rides.module.ts, rides.controller.ts, rides.service.ts, rides.mapper.ts
apps/api/src/trips/ (créé) : trips.module.ts, trips.controller.ts, trips.service.ts,
     trip-page.controller.ts, trip-page.ts
apps/api/src/network/ (GET /localities, toLocalityOption), live/live.events.ts, live.service.ts,
     live.module.ts, notifications/notifications.module.ts, users/users.service.ts,
     users/enums-sync.test.ts, setup-app.ts (exclusion de /t), app.module.ts
apps/api/test/alternatives.e2e-test.ts (créé), utils.ts
apps/mobile/app/alternatives.tsx, rides/[id].tsx, rides/new.tsx (créés), _layout.tsx, share.tsx,
     (tabs)/alerts.tsx, (tabs)/profile.tsx, lines/[id].tsx
apps/mobile/src/api/alternatives.ts (créé), network.ts, queryClient.ts (+ test)
apps/mobile/src/rides/rideForm.ts (+ test), rideErrors.ts, src/trips/tripShare.ts (+ test) (créés)
apps/mobile/src/components/LouageStationCard.tsx, RideRow.tsx, LocalityChips.tsx, ValueStepper.tsx,
     TripShareCard.tsx, PhoneCard.tsx, AlternativesComponents.test.tsx (créés)
apps/mobile/src/notifications/PushProvider.tsx (canal), src/time/format.ts (+ test),
     src/i18n/locales/fr.json, ar.json
CLAUDE.md, docs/ARCHITECTURE.md, apps/api/README.md, apps/mobile/README.md, JOURNAL.md
```

### Commandes pour lancer et tester

```bash
pnpm --filter @buslive/api prisma:deploy    # nouvelles tables
pnpm --filter @buslive/api db:seed          # louages de démonstration
pnpm dev:api && pnpm dev:mobile
pnpm lint && pnpm typecheck && pnpm test && pnpm test:e2e
```

Pour voir la page de suivi : lancer un partage « Je suis dans le bus », toucher
« Envoyer le lien », puis ouvrir ce lien dans un navigateur connecté au même
Wi-Fi.

Résultats obtenus :

- lint, format et typecheck sans erreur ;
- tests unitaires : 115 dans shared, 56 dans l'API et 116 dans le mobile ;
- tests e2e : **131**, dont 22 nouveaux. Ils vérifient notamment :
  - qu'**aucun numéro n'apparaît** dans la recherche ni chez un tiers, et
    qu'ils apparaissent après acceptation, de chaque côté ;
  - que deux acceptations simultanées ne dépassent pas les places ;
  - les annulations et leurs notifications, et la page web avec sa CSP ;
  - un lien de suivi **sans donnée personnelle**, l'arrivée détectée par un
    vrai partage, puis l'expiration et la désactivation ;
- `expo-doctor` : 20 sur 20 ; le bundle Android se construit (5,5 Mo) ;
- écart schéma ↔ base : « empty migration ».

**Pas encore testé sur un vrai téléphone.**

### À configurer soi-même

1. Appliquer la migration (`prisma:deploy`), puis relancer le seed (`db:seed`)
   pour les louages de démonstration.
2. **Remplacer les données de louage par des vraies** : emplacements, tarifs
   officiels, horaires (`louage-demo.ts`). La modération de la phase 10
   permettra de les gérer.
3. **Faire relire les nouveaux textes arabes** : alternatives, covoiturage,
   partage de trajet, téléphone, notifications.
4. **Plus tard (phase 11)** : l'adresse publique de l'API, pour que les liens de
   suivi s'ouvrent en dehors du Wi-Fi ; la vérification du téléphone par SMS ;
   une recherche de localités quand toute la Tunisie sera couverte.

### Message de commit proposé

```
feat(alternatives): louages, covoiturage et « Partager mon trajet »

- louages : stations proches (PostGIS), destinations, prix en millimes, données de démonstration
- covoiturage : demande puis acceptation, numéros échangés seulement après acceptation, places verrouillées
- notifications de covoiturage (canal « rides »), signalement des annonces, téléphone dans le profil
- lien de suivi secret (empreinte en base) et page web /t/<jeton> sans donnée personnelle
- mobile : écran Alternatives, trajets de covoiturage, partage du trajet en cours
```

## Phase 10 — Tableau de bord admin et modération (19/10/2026)

Choix validés avant de commencer :

- propositions d'**arrêts seulement** (les lignes et les horaires viendront par
  un import GTFS en phase 11) ;
- session web par **cookie httpOnly** ;
- édition du réseau limitée aux **gouvernorats, arrêts et louages**.

### Ce qui a été fait et pourquoi

**Règles et formats (`@buslive/shared`, `admin.ts`, testés)**

- Formats de toutes les routes admin : tableau de bord, files de modération,
  comptes, réseau, journal.
- `STOP_PROPOSAL_RULES` : 5 propositions par jour, refus à moins de 30 m d'un
  arrêt existant, précision GPS de 50 m au moins, score de confiance minimal.
- Nouvelle raison de points `STOP_APPROVED` (+5), et nouvelle notification
  « arrêt proposé examiné », en français et en arabe.

**API**

- **Base** (migration `moderation`) :
  - `users.suspended_at` ;
  - `stops.proposed_line_ids` et `reviewed_at` ;
  - `reports.moderated_at` et `ride_flags.resolved_at` ;
  - la table **`moderation_actions`**, en **ajout seul** : un trigger PostgreSQL
    refuse toute modification ou suppression, et un test le prouve.
- **Session web** (`/auth/web/login`, `refresh`, `logout`) :
  - le refresh token est posé dans un **cookie `HttpOnly`, `SameSite=Strict`**,
    limité à `/api/v1/auth/web`, et `Secure` en production. Il n'apparaît
    jamais dans le corps des réponses ;
  - l'origine de la requête est vérifiée contre `CORS_ORIGINS` (protection
    CSRF) ;
  - **seuls les modérateurs** obtiennent une session ;
  - la rotation et la détection de vol sont les mêmes que pour l'app mobile,
    dont les routes n'ont pas changé.
- **Suspension** : connexion et rafraîchissement refusés, toutes les sessions
  révoquées.
- **Module `admin`** (`@MinRole('MODERATOR')` sur tout le contrôleur, `ADMIN`
  sur les routes sensibles) :
  - **tableau de bord** : comptes, partages en direct, signalements par
    statut, lignes les plus signalées, covoiturage, notifications, et les 4
    files à traiter ;
  - **signalements** : confirmer ou démentir **par le même chemin que les
    votes** (les points ne sont versés qu'une fois), ou masquer ;
  - **arrêts déplacés** confirmés : appliquer la position ou classer, une seule
    fois ;
  - **arrêts proposés** : approuver, avec correction possible du nom et de la
    position (+5 points et une notification pour le proposant), ou refuser ;
  - **covoiturage signalé** : annuler le trajet (passagers prévenus) ou
    classer ;
  - **comptes** : recherche, suspension (seulement sur un rôle **inférieur**
    au sien), rôles (ADMIN seulement, jamais le sien). Changer un rôle force
    une reconnexion ;
  - **réseau** (ADMIN) : ouvrir un gouvernorat, corriger un arrêt, créer,
    modifier ou archiver une station de louage avec ses tarifs ;
  - **journal** : chaque action y est écrite **dans la même transaction**,
    avec les valeurs avant et après.
- **Propositions d'arrêts** (`POST /stops/proposals`, `GET /me/stop-proposals`) :
  - l'arrêt est créé en `PENDING`, donc **invisible** dans l'app ;
  - le gouvernorat et la localité sont repris de l'arrêt voisin ;
  - une zone non couverte est refusée.
- **Premier administrateur** : `pnpm --filter @buslive/api user:role <email> ADMIN`.

**Admin web (`apps/admin`, nouveau)**

- React, Vite, React Router, TanStack Query et Leaflet.
- **Pages** : connexion, tableau de bord, signalements, arrêts (cartes « position
  actuelle / proposée », correction par un clic sur la carte), covoiturage,
  comptes, réseau, journal.
- **Sécurité** :
  - access token en mémoire seulement ;
  - **CSP** stricte ajoutée au build ;
  - aucun HTML injecté ;
  - le rôle est vérifié par l'API sur chaque route.
- Les pages avec une carte sont chargées à la demande, ce qui allège le reste
  de l'admin (Leaflet est dans un fichier à part).

**Mobile**

- **Appui long sur la carte** → « Proposer un arrêt » : nom en français, nom en
  arabe facultatif, lignes probables (déduites des arrêts voisins). Il faut être
  **sur place** (à moins de 150 m) ; la position sert seulement à ce contrôle.
- Profil → « Mes arrêts proposés », avec leur statut.

### Écarts et problèmes rencontrés

- **Versions** : React Router 8 et jsdom 30 exigent Node 22.22. J'ai pris React
  Router 7 et jsdom 29 (c'est noté dans CLAUDE.md).
- **Schéma Prisma** : mon premier script a ajouté les champs de proposition au
  modèle `Line` au lieu de `Stop` (les deux ont un champ `proposedById`). Je
  l'ai repéré dans le SQL généré, avant application, puis corrigé et recréé.
- **Carte** : Leaflet écrit les couleurs comme attributs SVG, qui n'acceptent
  pas les variables CSS : j'utilise des couleurs fixes.
- **Bundle de l'admin** : 589 Ko en un seul fichier. En chargeant les pages avec
  carte à la demande, on passe à 424 Ko (129 Ko compressés), plus Leaflet à part.
- **Limites assumées** :
  - une suspension ou un changement de rôle ne prend pleinement effet qu'à
    l'expiration de l'access token en cours (15 min au plus) ;
  - le cache des parcours peut garder l'ancienne position d'un arrêt déplacé
    pendant quelques minutes ;
  - un arrêt approuvé n'est pas rattaché au parcours d'une ligne : ce sera fait
    avec l'import GTFS.

### Fichiers créés ou modifiés

```
packages/shared/src/admin.ts, admin.test.ts (créés), notifications.ts, trust.ts, index.ts
apps/api/prisma/schema.prisma, migrations/20261019114110_moderation/, prisma/scripts/set-role.ts (créé)
apps/api/src/admin/ (créé) : admin.module.ts, admin.controller.ts, admin.filters.ts,
     admin-dashboard.service.ts, admin-moderation.service.ts, admin-users.service.ts,
     admin-network.service.ts, moderation-log.service.ts
apps/api/src/proposals/ (créé) : proposals.module.ts, proposals.controller.ts, proposals.service.ts
apps/api/src/auth/web-auth.controller.ts (créé), auth.service.ts, auth.module.ts,
     refresh-token.service.ts
apps/api/src/reports/reports.service.ts (moderate), reports.module.ts, rides/rides.service.ts,
     rides.module.ts, setup-app.ts (CORS), app.module.ts, users/enums-sync.test.ts, package.json
apps/api/test/admin.e2e-test.ts (créé), utils.ts, test-env.cjs
apps/admin/ (créé) : package.json, vite.config.ts, tsconfig.json, index.html, .env.example,
     README.md, src/main.tsx, App.tsx, styles.css, api/http.ts (+ test), api/admin.ts,
     auth/AuthProvider.tsx, components/Layout.tsx, StopMap.tsx, lib/format.ts (+ test),
     pages/*.tsx (+ LoginPage.test.tsx), test/setup.ts
apps/mobile/app/stops/propose.tsx (créé), (tabs)/index.tsx (appui long), (tabs)/profile.tsx,
     _layout.tsx, src/api/proposals.ts, src/proposals/proposalForm.ts (+ test),
     src/components/MyProposalsCard.tsx (créés), src/api/network.ts, queryClient.ts,
     src/i18n/locales/fr.json, ar.json
eslint.config.mjs (bloc admin), package.json (dev:admin), pnpm-lock.yaml
CLAUDE.md, README.md, docs/ARCHITECTURE.md, apps/api/README.md, apps/mobile/README.md, JOURNAL.md
```

### Commandes pour lancer et tester

```bash
pnpm install
pnpm --filter @buslive/api prisma:deploy
pnpm --filter @buslive/api user:role ton-email@exemple.tn ADMIN
pnpm dev:api          # puis, dans un second terminal :
pnpm dev:admin        # http://localhost:5173
pnpm lint && pnpm typecheck && pnpm test && pnpm test:e2e
```

Résultats obtenus :

- lint, format et typecheck sans erreur (dans les 4 projets) ;
- tests unitaires : 122 dans shared, 57 dans l'API, 120 dans le mobile, 8 dans
  l'admin ;
- tests e2e : **153**, dont 22 nouveaux sur l'admin. Ils vérifient notamment :
  - les rôles : 403 pour un compte simple ou un modérateur sur les routes
    ADMIN ;
  - le cookie de session : `HttpOnly`, `SameSite=Strict`, chemin limité,
    rotation, origine refusée, déconnexion ;
  - les décisions, avec des points versés une seule fois ;
  - le déplacement d'un arrêt appliqué ;
  - une proposition invisible, puis approuvée et visible, avec ses points et
    sa notification ; les refus pour doublon et pour zone non couverte ;
  - le covoiturage annulé ;
  - la suspension (connexion refusée, sessions révoquées) ;
  - les rôles ;
  - le réseau (gouvernorat, arrêt, louage) ;
  - un journal complet et **impossible à modifier ou effacer en SQL** ;
- builds de l'API et de l'admin réussis ; `expo-doctor` : 20 sur 20 ; bundle
  mobile de 5,5 Mo ;
- écart schéma ↔ base : « empty migration ».

**Pas testé dans un navigateur ni sur un téléphone** : j'ai seulement vérifié que
le serveur de développement de l'admin démarre et sert la page.

### À configurer soi-même

1. Appliquer la migration (`prisma:deploy`).
2. **Te nommer administratrice** :
   `pnpm --filter @buslive/api user:role <ton email> ADMIN`, puis te connecter
   sur <http://localhost:5173>.
3. Vérifier que `CORS_ORIGINS` (dans `apps/api/.env`) contient
   `http://localhost:5173`. C'est le cas de la valeur d'exemple.
4. Faire relire les nouveaux textes arabes (proposition d'arrêt, notification).
5. **Plus tard (phase 11)** :
   - servir l'admin et l'API sous le même site, en HTTPS ;
   - importer les lignes et les horaires (GTFS) ;
   - garder un œil sur la proportion de signalements démentis dans le tableau
     de bord, pour ajuster `TRUST_RULES`.

### Message de commit proposé

```
feat(admin): tableau de bord, modération et arrêts proposés

- API /admin : tableau de bord, signalements, arrêts déplacés et proposés, covoiturage signalé
- comptes : suspension (sessions révoquées), rôles ; réseau : gouvernorats, arrêts, louages
- journal de modération en ajout seul (trigger PostgreSQL), écrit dans la même transaction
- session web par cookie httpOnly SameSite=Strict, origine vérifiée, réservée aux modérateurs
- apps/admin (React + Vite + Leaflet) ; mobile : proposer un arrêt sur place, mes propositions
```

## Phase 11 — Tests, sécurité, préparation au déploiement (19/10/2026)

Choix validés avant de commencer :

- hébergement sur **un VPS avec Docker Compose** ;
- **import GTFS** dans cette phase ;
- **une seule instance** de l'API (Redis documenté pour plus tard) ;
- **journaux JSON** seulement (pas de Sentry).

### Ce qui a été fait et pourquoi

**Audit de sécurité et durcissement (API)**

- **Test de toutes les routes** (`test/security.e2e-test.ts`) : chaque route de
  Swagger est appelée sans jeton ; si elle n'est pas dans la liste
  `PUBLIC_ROUTES`, elle doit répondre 401. Une route publique ajoutée par
  erreur fait donc échouer le test.
- Corps JSON limité à **100 Ko** (413) ; délais `headersTimeout` et
  `requestTimeout` contre les connexions lentes.
- `TRUST_PROXY` : derrière Caddy, l'API lit la vraie IP du client (sinon la
  limitation par IP viserait le proxy et bloquerait tout le monde).
- En production, `CORS_ORIGINS` doit être en `https://` (refus de démarrer
  sinon), et des avertissements s'affichent au démarrage si un réglage est
  déconseillé (`PUSH_PROVIDER`, `TRUST_PROXY`, `LOG_FORMAT`, `CONTACT_EMAIL`).
- **Journaux JSON** (`LOG_FORMAT=json`) : une ligne par événement et une par
  requête (méthode, chemin, statut, durée, `requestId`). **Ni IP, ni corps, ni
  position** ; les jetons des liens de suivi sont masqués. C'est testé.

**Vie privée**

- **Suppression du compte** (`DELETE /me`, mot de passe demandé, dans le Profil
  de l'app) : les partages sont arrêtés, les trajets proposés annulés (les
  passagers sont prévenus), puis le compte est supprimé. Les signalements et
  les votes restent, **anonymes** (auteur à NULL), pour ne pas fausser les
  statistiques. Un modérateur doit d'abord perdre son rôle, car le journal de
  modération garde son nom.
- **Durées de conservation** (`RETENTION_RULES`, dans `@buslive/shared`), avec
  une purge quotidienne : dernière position d'un partage 7 jours, signalements
  1 an, passages observés 400 jours, etc.
- **Pages légales** servies par l'API, en français et en arabe :
  `/legal/privacy` (politique de confidentialité, durées tirées du code) et
  `/legal/account-deletion` (exigée par Google Play).

**Import GTFS** (les vraies lignes, à la place des données de démonstration)

- `pnpm --filter @buslive/api gtfs:import <dossier> --governorate … --prefix … --line-type …`
  fait un **essai à blanc** par défaut (tableau de ce qui serait créé ou mis à
  jour) ; `--apply` écrit le tout dans **une seule transaction**. Relancer
  l'import met à jour (idempotent).
- Lecture CSV maison (RFC 4180, BOM, fins de ligne Windows). Pour chaque sens,
  le parcours le plus fréquent est retenu, avec la médiane des temps de trajet.
  Noms arabes lus dans `translations.txt` ; tracé dans `shapes.txt`, sinon en
  lignes droites. Contrôles : coordonnées en Tunisie, heures au-delà de
  24 h acceptées.
- Mode d'emploi et modèles de fichiers dans `docs/gtfs/`.

**App mobile publiable**

- Profil EAS `production` : Android App Bundle, numéro de version
  auto-incrémenté, envoi vers la piste « test interne ».
- Clé Google Maps et `google-services.json` lus depuis les variables d'EAS
  (`app.config.ts`), jamais dans le dépôt.
- Permissions inutiles retirées (`SYSTEM_ALERT_WINDOW`, stockage).
- **Icônes** : bus jaune sur bleu nuit ; icône adaptative et monochrome
  Android ; écran de démarrage clair et sombre.
- Profil → « Confidentialité » : lien vers la politique, suppression du compte.

**Déploiement** (`deploy/`, procédures dans `docs/DEPLOIEMENT.md`)

- **Image de l'API** : Node 22.19, utilisateur non-root, OpenSSL (pour Prisma),
  aucun secret (`.dockerignore`).
- **Compose** : `db` (PostGIS, aucun port publié), `migrate` (applique les
  migrations puis s'arrête ; l'API attend qu'il ait réussi), `api` (contrôle de
  santé sur `/health/ready`), `caddy`, `backup`. Journaux Docker limités en taille.
- **Caddy** : HTTPS automatique (Let's Encrypt) sur **un seul domaine** :
  `/api`, `/socket.io`, `/t`, `/legal` vers l'API, et `/admin` pour l'admin
  statique. Le même domaine est nécessaire au cookie `SameSite=Strict` de l'admin,
  construite pour cela sous `/admin/` (`VITE_BASE_PATH`).
- **Sauvegardes** : `pg_dump` quotidien, gardé 14 jours ; script de restauration
  avec confirmation.

**Intégration continue et qualité**

- GitHub Actions (`.github/workflows/ci.yml`) : format, lint, types, tests,
  couverture, builds, assemblage de l'app mobile, migrations sur une base vide
  avec contrôle d'écart, seed lancé deux fois, tests e2e sur PostGIS. Aucun
  secret ni déploiement automatique.
- **Dependabot** : mises à jour hebdomadaires groupées, en excluant les
  versions figées (Expo, Prisma, majeures de TypeScript, NestJS, `pg`…).
- **Seuils de couverture** : shared (tests unitaires, mesuré 90 % des lignes) et
  API (tests e2e, mesuré 90 % des lignes, 73 % des branches) ;
  `pnpm test:coverage`.

**Test de charge** (`pnpm --filter @buslive/api load:test`)

- 20 passagers qui enchaînent les écrans, plus 200 clients temps réel, pendant 30 s :
  **98 requêtes/s, p95 352 ms, 0 erreur** sur le PC de développement.
- L'API est limitée par le **processeur** (94 % d'un cœur). Le profil a montré
  que le tri des numéros de ligne recréait un comparateur `Intl` à chaque
  comparaison : corrigé, le débit est passé de **58 à 98 requêtes/s**.
- Détails, limites et suites possibles dans `docs/SECURITE.md`, avec l'audit,
  le brouillon du formulaire Google Play, la déclaration de localisation en
  arrière-plan et la déclaration INPDP.

### Écarts et problèmes rencontrés

- **Réseau très lent** (4 à 30 Kio/s depuis npm) : la première image Docker a
  mis environ 30 minutes. J'ai ajouté un cache du magasin pnpm
  (`--mount=type=cache`) : les paquets téléchargés sont gardés d'une
  construction à l'autre.
- **OpenSSL absent** de l'image `node:…-slim` : le moteur de migrations de Prisma
  ne pouvait pas joindre la base. Ajouté dans une étape commune aux deux étages.
- **Client Prisma en « .ts »** dans l'image : l'API plantait au démarrage
  (`Cannot find module './internal/class.ts'`). Prisma choisit l'extension des
  imports d'après le `tsconfig.json`, pas encore copié quand `pnpm install`
  génère le client. Corrigé par `importFileExtension = "js"` dans
  `schema.prisma` (aucun effet sur la base : écart toujours vide).
- **Code en lecture seule** dans l'image : les fichiers appartiennent à root,
  l'utilisateur `node` qui fait tourner l'API ne peut pas les modifier.
- **Nom du projet Compose** : `docker-compose.prod.yml` s'appelait `buslive`, comme
  celui de développement. Lancé sur le PC, il aurait repris le conteneur et le
  volume de la base de développement. Renommé `buslive-prod`.
- **Seed dans l'image** : `prisma db seed` ne trouve pas `tsx` (absent du `PATH`) ;
  la documentation appelle directement `node_modules/.bin/tsx prisma/seed/index.ts`.
- **Avertissement `pg`** en test (« client.query() » simultanés) : il vient de
  Prisma 7.10, dans ses transactions, et non de notre code. Sans effet avec
  `pg` 8 ; `pg` 9 est exclu de Dependabot.
- **`pnpm audit`** : 4 alertes, toutes dans l'outillage de l'app mobile (CLI
  d'Expo, Jest), dont 3 sans correctif ; rien dans l'API ni dans l'admin.
- **`expo-doctor`** : 5 modules Expo avaient une nouvelle version corrective ;
  alignés avec `npx expo install --fix`. Le contrôle du schéma de configuration
  a échoué faute de réseau (connexion à l'API d'Expo).
- Une ligne parasite (`git check-ignore …`) traînait dans `.gitignore` : retirée.
- Un lancement de `pnpm test`, pendant la construction Docker, a vu l'admin
  répondre « no tests » ; relancé, tout passait (8 tests). Une seule
  occurrence, liée à la charge de la machine ; à surveiller dans la CI.
- **Limites assumées** :
  - les lectures publiques ne sont pas limitées en débit (voir `SECURITE.md`) ;
  - l'adresse email n'est pas vérifiée à l'inscription ;
  - pas de double authentification pour les administrateurs ;
  - une seule instance de l'API (pas de haute disponibilité : quelques secondes
    de coupure à chaque mise à jour) ;
  - image de l'API de 1,2 Go : elle garde les dépendances de développement (CLI
    Prisma pour les migrations, `tsx` pour le seed et l'import GTFS). On pourra
    l'alléger plus tard avec une image de migration séparée.

### Fichiers créés ou modifiés

```
packages/shared/src/privacy.ts (créé), index.ts, admin.ts (auteur nullable), jest.config.cjs, package.json
apps/api/src/common/logging/ (créé) : json-logger.ts, request-logger.ts, logging.test.ts
apps/api/src/account/ (créé) : account.module.ts, account.controller.ts, account.service.ts
apps/api/src/privacy/ (créé) : privacy.module.ts, retention.service.ts, legal-pages.ts, legal.controller.ts
apps/api/src/gtfs/ (créé) : csv.ts, gtfs-plan.ts, gtfs-apply.ts, gtfs.test.ts
apps/api/prisma/scripts/gtfs-import.ts (créé), schema.prisma, migrations/20261019125303_account_deletion/
apps/api/src/config/env.schema.ts (+ test), setup-app.ts, main.ts, app.module.ts, auth/auth.module.ts,
     reports/reports.service.ts, notifications/alert-engine.service.ts, rides/rides.service.ts,
     admin/admin-moderation.service.ts, network/network.mapper.ts (Intl.Collator)
apps/api/test/security.e2e-test.ts, gtfs.e2e-test.ts, load/load-test.ts, fixtures/gtfs-mini/ (créés),
     test-env.cjs, utils.ts, jest.e2e.config.cjs, package.json, .env.example, README.md
apps/admin/vite.config.ts, src/main.tsx, src/pages/ReportsPage.tsx, .env.example, README.md
apps/mobile/app.json, app.config.ts, eas.json, assets/*.png, app/(tabs)/profile.tsx,
     src/components/PrivacyCard.tsx, src/api/publicUrl.ts (créés), src/api/me.ts, src/auth/AuthProvider.tsx,
     src/trips/tripShare.ts, src/i18n/locales/fr.json, ar.json, package.json, README.md
deploy/ (créé) : api.Dockerfile, caddy.Dockerfile, Caddyfile, docker-compose.prod.yml,
     .env.production.example, backup.sh, restore.sh
.github/workflows/ci.yml, .github/dependabot.yml, .dockerignore (créés), .gitignore, package.json, pnpm-lock.yaml
docs/DEPLOIEMENT.md, docs/SECURITE.md, docs/gtfs/ (créés), docs/ARCHITECTURE.md
CLAUDE.md, README.md, JOURNAL.md
```

### Commandes pour lancer et tester

```bash
pnpm install
pnpm --filter @buslive/api prisma:deploy        # migration account_deletion
pnpm lint && pnpm format:check && pnpm typecheck
pnpm test                                       # tests unitaires
pnpm test:coverage                              # couverture avec seuils (base Docker démarrée)

# Import GTFS : essai à blanc sur le jeu de test, puis écriture
pnpm --filter @buslive/api gtfs:import test/fixtures/gtfs-mini --governorate TN-53 --prefix TEST --line-type URBAN
pnpm --filter @buslive/api gtfs:import test/fixtures/gtfs-mini --governorate TN-53 --prefix TEST --line-type URBAN --apply

# Test de charge (API démarrée dans un autre terminal : pnpm dev:api)
pnpm --filter @buslive/api load:test --users 20 --duration 30 --watchers 200

# Images de production, en local
docker build -f deploy/api.Dockerfile -t buslive-api .
```

Résultats obtenus :

- lint, format et typecheck sans erreur (4 projets) ;
- tests unitaires : 122 dans shared, 72 dans l'API, 120 dans le mobile, 8 dans
  l'admin ;
- tests e2e : **164** (dont 7 de sécurité et 4 d'import GTFS) ; couverture
  de l'API 90,5 % des lignes, au-dessus des seuils ;
- builds de shared, de l'API et de l'admin (aussi sous `/admin/`) ; bundle
  mobile assemblé (6,2 Mo) ;
- écart schéma ↔ base : « empty migration » ;
- aucune mention interdite dans le dépôt ;
- **pile de production testée en local** (projet Compose séparé, configuration
  de test supprimée ensuite) :
  - migrations appliquées par le service `migrate` ;
  - API saine (`/health/ready`) avec des journaux JSON et l'avertissement
    attendu (push désactivé) ;
  - API sous l'utilisateur `node`, code non modifiable ;
  - seed de production (gouvernorats seulement), `set-role` et essai à blanc
    GTFS lancés dans l'image ;
  - sauvegarde créée par le service `backup` ; restauration vérifiée (valeur
    modifiée, puis restaurée) ;
  - `Caddyfile` validé par `caddy validate` ; image Caddy construite et testée :
    `/admin` redirige vers `/admin/`, les routes de l'admin renvoient
    `index.html`, en-têtes de sécurité présents.
- **Pas testé** : HTTPS réel (il faut un domaine public), envoi FCM réel, build
  EAS de production, et l'app sur un téléphone avec l'API de production.

### À configurer soi-même

1. Appliquer la migration (`prisma:deploy`).
2. **Serveur** : louer un VPS (2 vCPU, 2 Go), un nom de domaine, puis suivre
   `docs/DEPLOIEMENT.md` (pare-feu, Docker, `.env.production`, clé Firebase).
3. **Google Cloud** : clé « Maps SDK for Android » restreinte au paquet et à
   l'empreinte SHA-1, déclarée dans EAS (`GOOGLE_MAPS_API_KEY`).
4. **EAS** : variables `GOOGLE_SERVICES_JSON` (fichier) et `EXPO_PUBLIC_API_URL`
   (`https://<domaine>/api/v1`) dans l'environnement `production`.
5. **Play Console** : compte développeur, fiche de l'app, formulaire « Sécurité
   des données » et déclaration de localisation en arrière-plan (brouillons et
   vidéo à faire dans `docs/SECURITE.md`), URL de la politique et de la
   suppression du compte.
6. **Juridique** : faire relire la politique de confidentialité, et faire la
   déclaration à l'**INPDP** avant le lancement.
7. **GitHub** : pousser le dépôt pour activer la CI et Dependabot ; protéger la
   branche `main` (CI obligatoire avant fusion).
8. **Données réelles** : préparer un GTFS des lignes de Mahdia et Ksour Essef
   (modèles dans `docs/gtfs/modele/`) ; ne pas lancer le seed de démonstration
   en production.
9. Faire relire les nouveaux textes arabes (confidentialité, suppression du
   compte, pages légales).
10. Copier les sauvegardes hors du serveur, et tester une restauration.

### Message de commit proposé

```
feat: sécurité, vie privée, import GTFS et déploiement

- audit : toutes les routes testées sans jeton, corps limité, délais, TRUST_PROXY, journaux JSON sans données personnelles
- suppression de compte (signalements anonymisés), durées de conservation et purge quotidienne
- pages /legal/privacy et /legal/account-deletion (fr/ar)
- import GTFS idempotent avec essai à blanc
- mobile publiable : profil EAS production (AAB), clé Maps par variable, permissions, icônes
- deploy/ : image API non-root, Compose (migrations, Caddy HTTPS, sauvegardes), docs/DEPLOIEMENT.md
- CI GitHub Actions, Dependabot, seuils de couverture, test de charge (tri des lignes 70 % plus rapide)
```

---

## Relecture du code — suites (28/12/2026)

Les points 1 à 17 de la relecture sont décrits dans leurs messages de commit
(branche `fix/relecture`, fusionnée dans `main`). Une sous-section par point
traité ensuite.

### Point 17 (suite) — « Réessayer » sur les alertes et « Mes covoiturages »

- **Fait** : l'erreur de chargement des alertes (onglet Alertes) a maintenant un
  bouton « Réessayer ». « Mes covoiturages » (écran Alternatives) n'affichait
  rien en cas d'erreur : il affiche sa carte avec un message et « Réessayer ».
  Nouvelle clé `alternatives.myRidesError` (fr et ar).
- **Fichiers** : `apps/mobile/app/(tabs)/alerts.tsx`,
  `apps/mobile/app/alternatives.tsx`, `apps/mobile/src/i18n/locales/fr.json`,
  `ar.json`, `apps/mobile/src/screens.test.tsx`.
- **Tester** : `pnpm --filter @buslive/mobile test` ; à la main, en mode avion,
  ouvrir l'onglet Alertes et l'écran Alternatives (connecté), puis « Réessayer »
  une fois le réseau revenu.

### Point 12 — Confirmation de l'adresse email

- **Fait** :
  - à l'inscription, un email (fr ou ar, selon la langue du compte) contient un
    lien de confirmation valable 7 jours. Le jeton (32 octets aléatoires) n'est
    gardé qu'en empreinte SHA-256 (`email_verification_tokens`) ; un nouvel
    envoi remplace l'ancien lien. L'inscription ne peut jamais échouer à cause
    de l'email ;
  - le lien ouvre une page HTML (`GET /api/v1/auth/verify-email?token=…`, sous
    `/api` : aucun changement de Caddy) qui confirme l'adresse, ou indique que
    le lien est expiré ou déjà utilisé. Le jeton est dans la requête, que les
    journaux n'écrivent pas ;
  - `POST /api/v1/auth/verify-email/resend` (connecté, 3 par heure) renvoie
    l'email ; 409 si l'adresse est déjà confirmée, 503 si l'envoi échoue ;
  - envoi par `EMAIL_SENDER` : `log` (défaut, l'email complet s'affiche dans la
    console en développement), `brevo` (API HTTP de Brevo, clé
    `BREVO_API_KEY`, expéditeur `EMAIL_FROM`), `memory` (tests e2e, refusé en
    production). Les liens utilisent `PUBLIC_URL` (https obligatoire en
    production avec Brevo) ;
  - compte non confirmé : il garde l'accès, mais le poids de ses signalements
    et de ses votes est multiplié par 0,5 (`TRUST_RULES.unverifiedWeightFactor`,
    dans `voteWeight`). Le poids d'un partage en direct ne change pas ;
  - tâche quotidienne `UnverifiedAccountsService` : rappel par email à 3 jours,
    suppression à 30 jours (via `AccountService.eraseUnverified`, mêmes effets
    qu'une suppression demandée : partages arrêtés, annonces futures
    annulées). Garde-fous : un compte n'est supprimé que si le rappel est parti
    au moins 27 jours avant ; rien n'est fait si les emails ne partent pas
    vraiment (`EMAIL_PROVIDER=log`) ; un modérateur ou un administrateur n'est
    jamais supprimé ;
  - les comptes existants sont marqués confirmés par la migration
    (`email_verified_at = created_at`) ;
  - mobile : carte « Confirme ton adresse email » dans le Profil (renvoyer
    l'email, « J'ai confirmé mon adresse » qui recharge le profil), message
    après l'inscription. Un profil en cache sans le champ compte comme
    confirmé jusqu'au prochain rafraîchissement ;
  - admin : « email non confirmé » dans la liste des utilisateurs ;
  - page de confidentialité (fr/ar) et `docs/SECURITE.md` : Brevo comme
    sous-traitant, durées (30 jours, lien 7 jours) ; les liens expirés sont
    purgés par `RetentionService`.
- **Fichiers** :
  - shared : `auth.ts` (`EMAIL_VERIFICATION_RULES`,
    `unverifiedAccountCutoffs`), `trust.ts`, `privacy.ts`, `user.ts`,
    `admin.ts` et leurs tests ;
  - API : `prisma/schema.prisma`, migration
    `20261228120000_email_verification`, `src/email/` (nouveau),
    `src/email-verification/` (nouveau), `src/account/` (dont
    `unverified-accounts.service.ts`), `src/auth/auth.service.ts`,
    `auth.module.ts`, `src/users/users.service.ts`,
    `src/admin/admin-users.service.ts`, `src/reports/trust.service.ts`,
    `src/privacy/legal-pages.ts`, `retention.service.ts`,
    `src/config/env.schema.ts`, `src/main.ts`, `.env.example`, tests unitaires
    et e2e (`test/auth.e2e-test.ts`, `security.e2e-test.ts`, `utils.ts`,
    `test-env.cjs`) ;
  - mobile : `src/components/EmailVerificationCard.tsx` (nouveau),
    `app/(tabs)/profile.tsx`, `app/auth/register.tsx`, `src/api/me.ts`,
    `fr.json`, `ar.json`, tests ;
  - admin : `src/pages/UsersPage.tsx` ; docs : `SECURITE.md`,
    `ARCHITECTURE.md`.
- **Tester** :
  - `pnpm db:up`, puis, dans `apps/api` : `npx prisma migrate deploy`, et
    `npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script`
    (doit afficher « empty migration ») ;
  - `pnpm test`, puis `pnpm test:e2e` (5 tests de confirmation dans
    `auth.e2e-test.ts`, la tâche quotidienne dans `security.e2e-test.ts`) ;
  - à la main : s'inscrire avec `EMAIL_PROVIDER=log`, copier le lien affiché
    dans la console, l'ouvrir dans un navigateur, puis « J'ai confirmé mon
    adresse » dans le Profil ;
  - avant la production : compte Brevo, domaine expéditeur validé,
    `BREVO_API_KEY`, `EMAIL_FROM`, `PUBLIC_URL`.

### Point 12 (suite) — Interrupteur de la suppression des comptes non confirmés

- **Fait** :
  - nouvelle variable `DELETE_UNVERIFIED_ACCOUNTS` (`true` / `false`),
    **désactivée par défaut**, même avec `EMAIL_PROVIDER=brevo` ;
  - désactivée : la tâche quotidienne envoie toujours le rappel à 3 jours, mais
    ne cherche ni ne supprime aucun compte ; l'email, la politique de
    confidentialité (texte et tableau des durées) et la carte du Profil
    n'annoncent aucune suppression ;
  - activée : comportement d'avant, inchangé (suppression à 30 jours, et au
    moins 27 jours après le rappel ; jamais un modérateur ni un
    administrateur), annoncée dans l'email, la politique et l'app ;
  - l'app sait si la suppression la concerne grâce au nouveau champ du profil
    `deletedIfUnverified` (`false` pour un ancien profil en cache) ; le texte de
    la carte est coupé en deux clés (`verification.message`,
    `verification.deletion`).
- **Fichiers** :
  - shared : `user.ts` (+ test), commentaires de `auth.ts` et `privacy.ts` ;
  - API : `src/config/env.schema.ts` (+ test), `.env.example`,
    `src/account/unverified-accounts.service.ts` (+ test),
    `src/email-verification/verification-content.ts`,
    `email-verification.service.ts` (+ test), `src/privacy/legal-pages.ts`,
    `legal-pages.test.ts` (nouveau), `legal.controller.ts`,
    `src/users/users.service.ts`, `users.service.test.ts` (nouveau),
    `test/security.e2e-test.ts`, `test/auth.e2e-test.ts`, `test/test-env.cjs` ;
  - mobile : `src/components/EmailVerificationCard.tsx` (+ test), `fr.json`,
    `ar.json`, profils de test (`client.test.ts`, `AuthProvider.test.tsx`,
    `ShareProvider.test.tsx`, `backgroundTask.test.ts`) ;
  - docs : `SECURITE.md`, `ARCHITECTURE.md`.
- **Tester** :
  - `pnpm test` ; `pnpm test:e2e` (la tâche quotidienne y est testée
    désactivée, puis activée, avec la règle des 27 jours) ;
  - à la main : `/legal/privacy` ne parle pas de suppression ; avec
    `DELETE_UNVERIFIED_ACCOUNTS=true` dans `apps/api/.env` (puis redémarrage de
    l'API), la page et l'email affiché dans la console l'annoncent.

### Point 12 (suite) — Pas de suppression sans email qui l'annonce (29/12/2026)

- **Problème** : avec `DELETE_UNVERIFIED_ACCOUNTS` désactivée pendant des mois,
  les rappels partaient sans parler de suppression. À l'activation, le premier
  passage de la tâche supprimait aussitôt les comptes de plus de 30 jours dont
  le rappel avait plus de 27 jours : des comptes jamais prévenus.
- **Fait** :
  - nouvelle colonne `users.deletion_notice_sent_at` (migration
    `20261229120000_deletion_notice`) : date du premier email qui annonce la
    suppression. La suppression l'exige, partie depuis au moins 27 jours
    (`deleteNoticeSentBefore` dans `unverifiedAccountCutoffs`) ; `NULL` ne
    passe jamais ce filtre ;
  - l'email d'inscription et le rappel annoncent la suppression (si elle est
    activée, pour un compte simple, avec un envoi réel) et notent l'annonce ;
  - un compte déjà relancé sans annonce reçoit d'abord un nouvel email
    (`DELETION_NOTICE`, objet « Sans confirmation, ton compte sera
    supprimé ») : il est supprimé au plus tôt 27 jours après ;
  - l'email donne la date (« à partir du 27/01/2027 », heure de Tunis), calculée
    par `unverifiedDeletionFrom` (shared) ; la même date est dans le profil
    (`deletionFrom`, qui remplace `deletedIfUnverified`) et sur la carte du
    Profil. Pas de date tant qu'aucun email ne l'a annoncée ;
  - tant que la suppression est désactivée, la tâche retire les annonces
    passées : si elle est réactivée, chacun est prévenu à nouveau, avec une
    nouvelle date ;
  - rapport de la tâche : `{ reminded, notified, deleted, skipped }`.
- **Fichiers** :
  - shared : `auth.ts` (+ test), `clock.ts` (`formatTunisDate`, test dans
    `passages.test.ts`), `user.ts` (+ test) ;
  - API : `prisma/schema.prisma`, migration `20261229120000_deletion_notice`,
    `src/account/unverified-accounts.service.ts` (+ test),
    `src/email-verification/email-verification.service.ts`,
    `verification-content.ts`, `email-verification.test.ts`,
    `src/users/users.service.ts` (+ test), `.env.example`,
    `test/security.e2e-test.ts`, `test/auth.e2e-test.ts` ;
  - mobile : `src/components/EmailVerificationCard.tsx` (+ test), `fr.json`,
    `ar.json`, profils de test (`client.test.ts`, `AuthProvider.test.tsx`,
    `ShareProvider.test.tsx`, `backgroundTask.test.ts`) ;
  - docs : `SECURITE.md`, `ARCHITECTURE.md`.
- **Tester** :
  - `pnpm test` ; `pnpm test:e2e` (`security.e2e-test.ts` : désactivée, puis
    activée — un compte de 200 jours relancé sans annonce reçoit l'annonce et
    n'est pas supprimé —, puis 28 jours plus tard, puis désactivée de nouveau) ;
  - migration : `npx prisma migrate deploy`, puis
    `npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script`
    (doit afficher « empty migration »).
- **À relire par une personne arabophone** : « دون تأكيد، سيُحذف حسابك ابتداءً من … »
  (email), « دون تأكيد، سيُحذف الحساب ابتداءً من … » (app) et l'objet
  « دون تأكيد، سيُحذف حسابك – BusLive ».

### Point 18 — Accessibilité (mobile et admin) (29/12/2026)

- **Fait** (tests écrits d'abord, vus en échec, puis corrections) :
  - mobile :
    - `AppText` : les variantes `heading` et `title` ont le rôle « header »
      (TalkBack et VoiceOver permettent de sauter de titre en titre). Un grand
      chiffre qui n'est pas un titre passe `accessibilityRole="text"`
      (`StatsCard`) ;
    - `Button` : nom explicite (`accessibilityLabel`), gardé pendant le
      chargement, quand la roue remplace le texte ;
    - `SegmentedControl` : zone tactile de 44 points de haut (40 avant) ;
    - bus en direct : nouveau `LiveBusMarker` (`BusMarker.tsx`), annoncé
      « Bus de la ligne 10, en direct » (titre du marqueur, lu par Google Maps
      sur Android, et libellé pour iOS), sur la Carte et le détail d'une ligne ;
      les arrêts du détail d'une ligne ont aussi leur nom en titre ;
  - admin :
    - contour visible au focus clavier sur toute la page (`:focus-visible`,
      couleur du texte ; couleur des liens dans la barre latérale) ;
    - colonne des boutons nommée « Actions » (texte invisible à l'écran,
      `.visually-hidden`) dans Signalements, Covoiturage et Comptes ;
    - case « ouvert » de chaque gouvernorat nommée avec le gouvernorat
      (« Mahdia ouvert dans l'app ») : « Ouvert » seul était identique sur
      chaque ligne.
- **Fichiers** :
  - mobile : `src/components/AppText.tsx`, `Button.tsx`, `SegmentedControl.tsx`,
    `StatsCard.tsx`, `BusMarker.tsx`, `accessibility.test.tsx` (nouveau),
    `app/(tabs)/index.tsx`, `app/lines/[id].tsx`, `src/screens.test.tsx`,
    `fr.json`, `ar.json` (clé `map.liveBus`) ;
  - admin : `src/styles.css`, `src/pages/ReportsPage.tsx`, `RidesPage.tsx`,
    `UsersPage.tsx`, `NetworkPage.tsx`, `accessibility.test.tsx` (nouveau).
- **Tester** :
  - `pnpm test` (mobile : `accessibility.test.tsx` et `screens.test.tsx` ;
    admin : `src/pages/accessibility.test.tsx`) ;
  - à la main : sur Android, activer TalkBack, parcourir le Profil par titres
    et toucher un bus en direct ; dans l'admin, naviguer avec Tab.
- **À relire par une personne arabophone** : « حافلة الخط {{code}}، مباشر »
  (`map.liveBus`).

### Points 21, 22 et 24 — Configuration de production, sauvegardes chiffrées, CI du déploiement (29/12/2026)

- **Point 21 — modèle de configuration de production** :
  - `deploy/.env.production.example`, que le guide fait copier, était ignoré par
    git (règle `.env.*`) : il n'existait pas dans le dépôt. Exception ajoutée
    dans `.gitignore` (`!.env.production.example`) ; `deploy/.env.production`
    reste ignoré ;
  - le fichier contient des valeurs **factices** : toutes les variables de
    `apps/api/.env.example`, celles du Compose (`DOMAIN`, `POSTGRES_*`),
    `DELETE_UNVERIFIED_ACCOUNTS=false` et `BACKUP_AGE_RECIPIENT` (à remplir,
    sinon aucune sauvegarde) ;
  - test (`env.schema.test.ts`) : mêmes variables que `apps/api/.env.example`,
    aucune variable inconnue, refusé tel quel en production (secret JWT
    factice), valide et sans avertissement une fois le secret remplacé.
- **Point 22 — sauvegardes chiffrées** :
  - nouvelle image `deploy/backup.Dockerfile` (PostgreSQL 17 + age) ; `backup.sh`
    a trois commandes : `loop` (service quotidien, 14 jours), `once`
    (sauvegarde immédiate) et `restore` ;
  - `pg_dump` passe directement dans `age --encrypt` pour la clé PUBLIQUE
    `BACKUP_AGE_RECIPIENT` : rien en clair sur le disque ; `pipefail` et un
    fichier temporaire renommé à la fin : jamais de sauvegarde tronquée.
    Fichiers `buslive-AAAAMMJJ-HHMMSS.dump.age` ;
  - sans clé publique valide (`age1…`), le service refuse de sauvegarder, avec
    un message clair ;
  - `restore.sh <sauvegarde> <clé privée>` : la clé privée est montée en
    lecture seule le temps de la restauration, puis le script rappelle de
    l'effacer (`shred -u`). En cas d'échec, l'API reste arrêtée ;
  - `docs/DEPLOIEMENT.md` § 5 réécrit : création de la paire de clés, deux
    copies de la clé privée hors du serveur, avertissement (sans elle, les
    sauvegardes sont perdues), sauvegarde à la main, restauration, vérifications
    (le jour du premier déploiement, puis chaque trimestre), changement de clé ;
    tableau des secrets complété.
- **Point 24 — CI du déploiement** :
  - nouveau job `deploy` : construit les trois images de production (API, Caddy
    avec l'admin, sauvegarde), valide le Compose de production avec
    `.env.production.example` (`docker compose config`) et le `Caddyfile`
    (`caddy validate`, dans l'image construite) ;
  - job `e2e`, après le seed : `deploy/test-backup.sh` avec une clé **jetable**
    (aucun secret) — sauvegarde chiffrée, refus d'une autre clé, restauration
    dans une base vide, mêmes données table par table (dont les colonnes
    PostGIS), puis nouvelle restauration par-dessus la base remplie et modifiée
    (le cas de `restore.sh`) ; enfin `prisma migrate diff --exit-code` sur la
    base restaurée (même schéma que `schema.prisma`).
- **Fichiers** : `.gitignore`, `deploy/.env.production.example` (nouveau),
  `deploy/backup.Dockerfile` (nouveau), `deploy/backup.sh`, `deploy/restore.sh`,
  `deploy/test-backup.sh` (nouveau), `deploy/docker-compose.prod.yml`,
  `.github/workflows/ci.yml`, `apps/api/src/config/env.schema.test.ts`,
  `docs/DEPLOIEMENT.md`, `docs/SECURITE.md`, `docs/ARCHITECTURE.md`,
  `README.md`. Les scripts de `deploy/` sont marqués exécutables dans git
  (`restore.sh` ne l'était pas : `./restore.sh` aurait échoué sur le serveur).
- **Tester** :
  - `pnpm --filter @buslive/api test -- src/config` ;
  - les parties Docker ne tournent que dans la CI (jobs `deploy` et `e2e`) ;
    sur une machine Linux avec Docker :
    `docker build -f deploy/backup.Dockerfile -t buslive-backup .`, puis
    `PGHOST=localhost PGUSER=… PGPASSWORD=… PGDATABASE=buslive bash deploy/test-backup.sh`.
- **À faire soi-même** : créer la paire de clés age et ses deux copies hors du
  serveur (`docs/DEPLOIEMENT.md` § 5.1 et 5.2), mettre la clé publique dans
  `BACKUP_AGE_RECIPIENT`, puis vérifier la première sauvegarde avec chaque copie
  (§ 5.5).

### Lot 1 (suite) — Image de sauvegarde sous Debian 12 (29/12/2026)

- **Problème** (CI de la PR #17) : `backup.Dockerfile` partait de
  `postgis/postgis:17-3.5`, construite sur Debian 11 (bullseye). Le dépôt
  PostgreSQL de Debian 11 a été retiré d'apt.postgresql.org : `apt-get update`
  échoue (404), donc l'image de sauvegarde ne se construit plus : échec du job
  `deploy`. Le job `e2e` construit la même image (étape « Sauvegarde chiffrée
  puis restauration », sa seule étape qui utilise apt) : même échec, et les
  étapes suivantes, dont les tests e2e, ne tournent pas.
- **Fait** : l'image part de `postgres:17-bookworm` (image officielle,
  Debian 12). Les scripts n'utilisent que `bash`, `pg_dump`, `pg_restore`,
  `psql`, `age`, `age-keygen` et des outils de base (`date`, `du`, `find`…) :
  rien de PostGIS côté client. Même utilisateur (root, aucune directive `USER`
  dans les deux images), mêmes droits sur les fichiers.
- **Fichiers** : `deploy/backup.Dockerfile`, `JOURNAL.md`.
- **Tester** : la CI (jobs `deploy` et `e2e`).

### Base PostgreSQL 17 + PostGIS 3.7 sous Debian 13 (29/12/2026)

- **Pourquoi** : `postgis/postgis:17-3.5` repose sur Debian 11, qui n'a plus de
  correctifs, et les étiquettes `*-3.5` ne sont plus mises à jour (README de
  docker-postgis, décembre 2026). Changer d'image (donc de glibc) une fois la
  base remplie peut corrompre les index de texte : on change maintenant, tant
  qu'aucune base n'est à conserver.
- **Fait** :
  - `postgis/postgis:17-3.7` en développement (`docker-compose.yml`), en CI
    (service du job `e2e`) et en production (`deploy/docker-compose.prod.yml`),
    ainsi que dans la commande de test du guide. Vérifié dans l'image :
    Debian 13.8 (trixie), PostgreSQL 17.12, PostGIS 3.7.0, glibc 2.41 ;
  - image de sauvegarde sur le même Debian : `postgres:17-trixie` (`pg_dump`
    17.12, age 1.2.1, utilisateur root) ;
  - CI : nouvelle étape « Versions de la base (Debian, PostgreSQL, PostGIS) »
    (après les migrations, quand la base est démarrée pour de bon), et versions
    de l'image de sauvegarde affichées avant son test ;
  - `postgis_tiger_geocoder`, `address_standardizer` et `fuzzystrmatch` : aucun
    usage dans le code, les migrations (seulement `postgis`, `pg_trgm`,
    `unaccent`) ni la documentation. L'image 3.7 ne les installe plus ; en
    développement, `docker/postgres/init` remplace de toute façon le script de
    l'image ;
  - guide (`docs/DEPLOIEMENT.md` § 3, « Image de la base ») : récupérer les
    correctifs (`pull db`, puis `up -d db`), et changer d'étiquette avec des
    données = sauvegarde, nouvelle base, restauration ;
  - `deploy/test-backup.sh` : comment le lancer sous Windows (Git Bash et
    Docker Desktop).
- **Vérifié en local** (Docker Desktop, base neuve) : migrations sans écart
  (« empty migration »), seed deux fois, tests unitaires (shared 146, admin 16,
  API 243, mobile 166), tests e2e (188), test des sauvegardes (les 6 étapes),
  puis `migrate diff --exit-code` sur la base restaurée.
- **Fichiers** : `docker-compose.yml`, `.github/workflows/ci.yml`,
  `deploy/docker-compose.prod.yml`, `deploy/backup.Dockerfile`,
  `deploy/test-backup.sh`, `docs/DEPLOIEMENT.md`, `JOURNAL.md`.
- **Tester** :
  - `pnpm db:up`, puis dans `apps/api` : `npx prisma migrate deploy` et
    `pnpm db:seed` ;
  - `pnpm test` et `pnpm test:e2e` ;
  - `docker build -f deploy/backup.Dockerfile -t buslive-backup .`, puis
    `deploy/test-backup.sh` (commande en tête du script).

### Point 25 — Build de production refusé s'il est mal configuré (29/12/2026)

- **Problème** : un build EAS `production` sans `GOOGLE_MAPS_API_KEY`, sans
  `GOOGLE_SERVICES_JSON` ou sans `EXPO_PUBLIC_API_URL` donnait quand même une
  app : carte vide, aucune notification, ou plantage au premier appel (une
  adresse en http est aussi bloquée par Android dans une version publiée).
- **Fait** :
  - `assertReleaseConfig` (fonctions pures dans `app.config.ts`) : sur la
    machine de build EAS (`EAS_BUILD`) et pour le profil `production`
    (`EAS_BUILD_PROFILE`), le build s'arrête avec la liste de TOUS les
    problèmes. Adresse exigée : `https://…/api/v1` ;
  - rien ne change pour Expo Go, les builds `development` et `preview`, la CI
    (`expo export`) ni la lecture de la configuration par `eas build` sur le PC
    (les variables « secret » d'EAS n'y sont pas disponibles) ;
  - les fonctions restent dans `app.config.ts` : Expo transpile ce fichier,
    mais pas un fichier TypeScript qu'il importerait (essayé : « Cannot find
    module ») ;
  - README du mobile (« Publier sur Google Play ») complété.
- **Fichiers** : `apps/mobile/app.config.ts`,
  `apps/mobile/src/config/appConfig.test.ts` (nouveau), `apps/mobile/README.md`,
  `JOURNAL.md`.
- **Tester** :
  - `pnpm --filter @buslive/mobile test -- src/config` ;
  - dans `apps/mobile` :
    `EAS_BUILD=true EAS_BUILD_PROFILE=production npx expo config --type public`
    (sous cmd : `set EAS_BUILD=true` et `set EAS_BUILD_PROFILE=production`
    avant) doit refuser et lister ce qui manque ; sans ces variables, la
    configuration s'affiche normalement.

### Point 19 — Confirmation avant les actions lourdes de l'admin (29/12/2026)

- **Problème** : un clic (ou un choix dans un menu) suffisait pour changer un
  rôle (sessions fermées), suspendre un compte, annuler un trajet de
  covoiturage (définitif, passagers prévenus), ouvrir ou fermer un gouvernorat
  (visible par tous) ou archiver une station de louage.
- **Fait** :
  - `src/lib/confirm.ts` : `confirmAction` (boîte native du navigateur) et les
    textes, qui nomment le compte, le trajet ou le gouvernorat et disent la
    conséquence (ex. « Ses 2 ligne(s) et 12 arrêt(s) deviennent visibles par
    tous les utilisateurs ») ;
  - branché dans Comptes (rôle, suspension), Covoiturage (annuler le trajet),
    Réseau (gouvernorat, archivage d'une station). Annulé : rien n'est envoyé,
    le menu et la case reprennent leur état ;
  - restent en un clic : les décisions sur les signalements (nombreuses,
    écrites au journal), « Classer » un trajet et « Réactiver » un compte.
- **Fichiers** : `apps/admin/src/lib/confirm.ts` (nouveau),
  `src/pages/UsersPage.tsx`, `RidesPage.tsx`, `NetworkPage.tsx`,
  `src/pages/confirmations.test.tsx` (nouveau), `apps/admin/README.md`,
  `JOURNAL.md`.
- **Tester** : `pnpm --filter @buslive/admin test` (9 tests ; sans les
  confirmations, 6 échouent) ; à la main, dans l'admin, « Suspendre » puis
  « Annuler » dans la boîte : rien ne change.

### Point 20 — Index pour les purges, la liste de l'admin et les votes (29/12/2026)

- **Problème** : la purge quotidienne (`RetentionService`) filtre
  `reports.created_at` et `stop_passage_observations.observed_at`, et la liste
  des signalements de l'admin trie par `created_at` : aucun index ne commençait
  par ces colonnes. `report_votes.user_id` (votes d'un compte, mis à NULL à sa
  suppression) n'avait que l'index unique `(report_id, user_id)`.
- **Fait** : migration `20261229140000_retention_indexes` (trois
  `CREATE INDEX`, écrite à partir de `prisma migrate diff`) et `@@index` dans
  `schema.prisma`. Plans mesurés avec `EXPLAIN` (parcours séquentiel interdit,
  pour voir l'index utilisable) :
  - purge des signalements : parcours de tout l'index `(user_id, created_at)`
    → `reports_created_at_idx` ;
  - liste de l'admin : lecture de toute la table puis tri → lecture de
    `reports_created_at_idx` à l'envers, sans tri ;
  - purge des passages observés : tout l'index `(direction_id, stop_id,
observed_at)` → `stop_passage_observations_observed_at_idx` ;
  - votes d'un compte : tout l'index unique → `report_votes_user_id_idx`.
- **Vérifié** :
  - base neuve (créée vide, puis supprimée) : les 15 migrations passent, aucun
    écart avec `schema.prisma` ;
  - base locale (avec le seed) : la migration passe, « empty migration »
    ensuite, le seed repasse sans changement.
- **Fichiers** : `apps/api/prisma/schema.prisma`,
  `apps/api/prisma/migrations/20261229140000_retention_indexes/migration.sql`
  (nouveau), `JOURNAL.md`.
- **Tester** : dans `apps/api`, `npx prisma migrate deploy`, puis
  `npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script`
  (doit afficher « empty migration »).

### Point 23 — Base et Adminer de développement joignables seulement depuis le PC (29/12/2026)

- **Problème** : `docker-compose.yml` publiait PostgreSQL (5432) et Adminer
  (8080) sur toutes les interfaces, avec le mot de passe du `.env`. Mesuré
  avant le changement : la base répondait depuis l'adresse Wi-Fi du PC, donc à
  tout appareil du même réseau. (La CSP, aussi relue pour ce point, n'avait pas
  de vrai problème.)
- **Fait** : ports publiés sur `127.0.0.1` seulement (`127.0.0.1:5432`,
  `127.0.0.1:8080`), avec un commentaire ; README complété.
- **Vérifié en local** :
  - après recréation du conteneur (données gardées : 14 arrêts) :
    `127.0.0.1:5432` et `localhost:5432` ouverts, adresse Wi-Fi et adresse WSL
    refusées ;
  - Prisma (`migrate diff`), puis les tests e2e, joignent toujours la base par
    `localhost` ;
  - le chemin du téléphone : `pnpm dev:api`, puis appel par l'adresse Wi-Fi du
    PC (comme le téléphone) : `/api/v1/health/ready` répond 200 avec PostGIS
    3.7.0, `/api/v1/stops/nearby` renvoie les arrêts. L'API écoute toujours sur
    toutes les interfaces ; seul l'accès direct à la base est fermé.
- **Fichiers** : `docker-compose.yml`, `README.md`, `JOURNAL.md`.
- **Tester** : `pnpm db:up` (le conteneur est recréé), puis `docker port
buslive-db-1` doit afficher `127.0.0.1:5432` ; sur le téléphone, l'app doit
  afficher la carte et les prochains passages comme avant.

### Point 27 — Tests des parcours du compte et des actions de l'admin (29/12/2026)

- **Problème** : la suppression du compte (Profil → Confidentialité, exigée par
  Google Play) et l'écran de connexion n'avaient aucun test d'écran ; dans
  l'admin, les décisions de modération n'étaient pas testées (les actions avec
  confirmation le sont depuis le point 19).
- **Fait** (cas importants seulement) :
  - mobile, `src/accountFlows.test.tsx` (12 tests) :
    - suppression : aucun bouton sans compte ; bouton inactif sans mot de
      passe ; « Annuler » dans la confirmation ne supprime rien ; confirmée,
      suppression avec le mot de passe, message, retour au Profil ; échecs
      (403 mot de passe, 409 compte de modération, réseau) avec leur message,
      le compte reste ;
    - connexion : email invalide signalé sans appel à l'API ; identifiants
      valides → connexion puis retour ; refus 401, 429 et réseau avec leur
      message ;
  - admin, `src/pages/moderation.test.tsx` (13 tests) :
    - signalements : file « à examiner » par défaut ; Confirmer, Démentir et
      Masquer envoient la bonne décision ; aucun bouton pour un signalement
      décidé et caché ; « compte supprimé » pour un auteur supprimé ;
      changement de filtre ; message d'erreur de l'API affiché tel quel ;
    - arrêts : appliquer ou classer un déplacement ; doublon possible sous
      80 m ; approuver un arrêt proposé avec les noms corrigés ; refuser.
- **Fichiers** : `apps/mobile/src/accountFlows.test.tsx` (nouveau),
  `apps/admin/src/pages/moderation.test.tsx` (nouveau), `JOURNAL.md`.
- **Tester** : `pnpm test`.

### Point 28 — Documentation des emails (Brevo) et du développement (29/12/2026)

- **Problème** : la mise en place des emails de confirmation n'était décrite
  nulle part. `deploy/.env.production.example` renvoyait à `DEPLOIEMENT.md`
  pour SPF et DKIM, sans section correspondante. La clé Brevo manquait au
  tableau des secrets, et rien ne disait où trouver le lien de confirmation en
  développement.
- **Fait** :
  - `docs/DEPLOIEMENT.md`, nouvelle sous-section « Emails (Brevo) » à la fin de
    la section 1 (aucune section renumérotée) : domaine expéditeur à
    authentifier (code de vérification, DKIM, un seul SPF, DMARC conseillé),
    clé d'API, valeurs de `.env.production` (`EMAIL_PROVIDER`,
    `BREVO_API_KEY`, `EMAIL_FROM`, `EMAIL_FROM_NAME`, `PUBLIC_URL` en https),
    refus de démarrage de l'API si une valeur manque, vérification avec une
    vraie adresse ;
  - `DELETE_UNVERIFIED_ACCOUNTS` expliquée : désactivée par défaut, délais
    (30 jours après la création, 27 jours après l'annonce), modérateurs
    jamais supprimés, annonces retirées si on la désactive, sans effet tant
    que les emails ne partent pas ;
  - tableau des secrets : ligne `BREVO_API_KEY` (rotation sans coupure :
    nouvelle clé, `up -d api`, puis suppression de l'ancienne) ;
  - `README.md` : en développement, l'email complet (avec le lien) s'affiche
    dans la console de l'API ; la CI affiche les versions de la base.
- **Fichiers** : `docs/DEPLOIEMENT.md`, `README.md`, `JOURNAL.md`.
- **Tester** : `pnpm format:check` ; en développement, créer un compte dans
  l'app, puis ouvrir sur le PC le lien affiché dans la console de l'API.

### Point 26 — Une seule version de Node, lue dans .nvmrc (29/12/2026)

- **Problème** : `.nvmrc` indiquait « 22 » (nvm aurait pris la dernière 22.x),
  alors que la CI (`NODE_VERSION: '22.19.0'`) et les images Docker
  (`node:22.19-…`) utilisent 22.19. Deux sources pour la même version.
- **Fait** :
  - `.nvmrc` : `22.19.0` (version exacte des postes, de la CI et des images) ;
  - CI : les deux jobs qui installent Node (`quality`, `e2e`) lisent la
    version avec `node-version-file: .nvmrc` ; la variable `NODE_VERSION`
    est supprimée. `actions/checkout@v7`, `actions/setup-node@v7` et
    `actions/cache@v6` sont gardés ;
  - commentaires des deux Dockerfiles et du `ci.yml` : pour changer de
    version, modifier `.nvmrc`, puis `deploy/api.Dockerfile` et
    `deploy/caddy.Dockerfile` (une étiquette d'image Docker ne peut pas lire
    `.nvmrc`) ;
  - `README.md` (prérequis) : version de référence 22.19.0, minimum 22.18
    (`engines`, inchangé).
- **Fichiers** : `.nvmrc`, `.github/workflows/ci.yml`, `deploy/api.Dockerfile`,
  `deploy/caddy.Dockerfile`, `README.md`, `JOURNAL.md`.
- **Tester** : `nvm use` (ou `fnm use`) dans le dossier doit choisir 22.19.0 ;
  sur GitHub, l'étape « Setup Node » de la CI doit afficher 22.19.0.

### Compte suspendu : message clair à la connexion (29/12/2026)

- **Problème** : un compte suspendu par la modération qui se connecte dans
  l'app voyait « Une erreur est survenue. ». L'API refuse pourtant avec un 403
  précis (`checkNotSuspended`), mais `authErrorMessage` ne traitait pas ce code.
- **Fait** :
  - `authErrorMessage` : 403 → `auth.errors.suspended`. Pour l'app, c'est le
    seul refus 403 de `/auth/login` (les autres 403 concernent la connexion web
    de l'admin), et l'inscription n'en renvoie pas ;
  - textes : « Ce compte est suspendu. Contacte l’équipe BusLive. » et
    « تم تعليق هذا الحساب. تواصل مع فريق BusLive. » (à faire relire par une
    personne arabophone) ;
  - tests écrits d'abord, vus en échec : `errorMessages.test.ts` (français et
    arabe) et l'écran de connexion dans `accountFlows.test.tsx` (le message
    affiché est celui de l'app, pas le texte de l'API).
- **Fichiers** : `apps/mobile/src/auth/errorMessages.ts`,
  `apps/mobile/src/auth/errorMessages.test.ts`, `apps/mobile/src/accountFlows.test.tsx`,
  `apps/mobile/src/i18n/locales/fr.json`, `apps/mobile/src/i18n/locales/ar.json`,
  `JOURNAL.md`.
- **Tester** : `pnpm test` ; à la main, suspendre un compte dans l'admin
  (Comptes), puis essayer de s'y connecter dans l'app.

## Essai sur téléphone (Expo Go) — corrections (29/12/2026)

Problèmes trouvés par Ines en ouvrant l'app sur son téléphone Android avec
Expo Go. Branche `fix/essai-telephone`, un commit par point.

### Sens d'écriture : le français s'affichait de droite à gauche

- **Cause** : au démarrage, Android calcule
  `isRTL = forceRTL || (allowRTL && langue du téléphone en RTL)` (`I18nUtil`
  de React Native, même règle sur iOS). `requestDirection` appelait toujours
  `allowRTL(true)` puis `forceRTL(false)` pour le français : sur un téléphone
  en arabe, l'interface restait donc de droite à gauche, même après le
  redémarrage. Le garde-fou anti-boucle enregistrait alors « ltr » et ne
  s'effaçait jamais (il ne l'est que quand le sens est bon) : à chaque
  démarrage suivant, l'app abandonnait sans réessayer. Dans Expo Go, ces deux
  réglages sont ceux d'Expo Go, partagés par tous les projets et gardés d'une
  session à l'autre.
- **Fait** :
  - `requestDirection` fixe `allowRTL` ET `forceRTL` d'après la langue de
    l'app (les deux à `false` en français, à `true` en arabe) : le sens ne
    dépend plus ni du téléphone ni d'un réglage laissé dans Expo Go ;
  - garde-fou daté (`{ direction, at }`), valable 60 s : il évite toujours
    une boucle de redémarrages, mais un garde-fou d'un démarrage précédent (ou
    de l'ancien format) n'empêche plus la correction.
- **Tests** : nouveau `src/i18n/direction.test.ts` (9 tests), qui reproduit la
  règle d'Android (réglages gardés, langue du téléphone, sens lu au
  démarrage). 4 échouaient avant la correction : français sur un téléphone en
  arabe, retour de l'arabe au français, ancien garde-fou, changement de
  langue dans le Profil.
- **Fichiers** : `apps/mobile/src/i18n/direction.ts`,
  `apps/mobile/src/i18n/direction.test.ts` (nouveau), `apps/mobile/README.md`,
  `JOURNAL.md`.
- **Tester** : ouvrir l'app dans Expo Go, langue française : titres à gauche,
  onglets dans l'ordre Carte → Profil de gauche à droite. Passer en arabe dans
  le Profil (redémarrage), puis revenir au français.

### Notifications : « Cannot find native module 'ExpoTopicSubscriptionModule' » dans Expo Go

- **Cause** (deux défauts) :
  - `isExpoGo()` comparait `Constants.executionEnvironment` à « storeClient ».
    Cette valeur désigne aussi un build de développement (d'après
    expo-constants), et avec le SDK 58 elle ne valait pas « storeClient » dans
    Expo Go : `pushSupport()` répondait « supported », et l'app chargeait
    expo-notifications. Le test officiel est `isRunningInExpoGo()` d'`expo`
    (présence du module natif « ExpoGo »), celui d'expo-notifications lui-même ;
  - au chargement, expo-notifications appelle `requireNativeModule` pour 13
    modules natifs, dont `ExpoTopicSubscriptionModule`, absent d'Expo Go.
    L'erreur ne pouvait pas être interceptée : Metro signale
    (`ErrorUtils.reportFatalError`) un module qui échoue à son chargement, même
    si la promesse de `import()` a un `.catch()`.
- **Fait** :
  - `isExpoGo()` → `isRunningInExpoGo()` (sert aussi au partage en direct :
    l'arrière-plan est bien utilisé dans un build de développement) ;
  - `pushSupport()` vérifie, sans erreur (`requireOptionalNativeModule`), que
    les 13 modules natifs sont là ; sinon nouvel état « unavailable », avec un
    message dans le Profil et l'onglet Alertes (fr/ar) ;
  - `load()` refuse de charger le module si `pushSupport()` n'est pas
    « supported » (erreur ordinaire, interceptée par les appelants) ;
  - `PushProvider` calcule `pushSupport()` une seule fois.
- **Tests** : nouveau `src/notifications/push.test.ts` (6 tests) ; 3
  échouaient avant la correction (Expo Go détecté, état « expoGo », état
  « unavailable »). Un test compare la liste des modules natifs aux fichiers
  d'expo-notifications : une mise à jour qui en ajoute un le fait échouer.
- **Fichiers** : `apps/mobile/src/live/environment.ts`,
  `apps/mobile/src/notifications/push.ts`, `apps/mobile/src/notifications/push.test.ts`
  (nouveau), `apps/mobile/src/notifications/PushProvider.tsx`,
  `apps/mobile/app/(tabs)/alerts.tsx`, `apps/mobile/src/i18n/locales/fr.json`,
  `apps/mobile/src/i18n/locales/ar.json`, `apps/mobile/README.md`, `JOURNAL.md`.
- **Tester** : dans Expo Go, plus aucune erreur au démarrage ; Profil →
  Notifications affiche « Non reçues dans Expo Go : il faut le build de
  développement. ».

### Google Maps : le build EAS plantait sur la carte sans clé

- **Cause** : sans clé « Maps SDK for Android », Google Maps lève une erreur
  native dès la création de la carte : l'app plante, sans que JavaScript
  puisse l'intercepter. Seul Expo Go a sa propre clé. Or `app.config.ts`
  affirmait que le build de développement s'en passait, et seul le profil
  `production` exigeait la clé ; l'app créait la carte sans vérifier.
- **Fait** :
  - `app.config.ts` : `easBuildProfile()` ; sur la machine de build EAS, le
    profil `preview` (et tout profil autre que `development`) est refusé
    sans `GOOGLE_MAPS_API_KEY`, avec la commande `eas env:create` à lancer ;
    `development` affiche un avertissement ; `production` inchangé (liste
    complète). Nouveau `extra.googleMapsConfigured` (le build a-t-il une
    clé ?) ;
  - `src/config/maps.ts`, `mapsAvailable()` : Expo Go ou iPhone → oui ;
    build Android → seulement avec une clé ;
  - Carte et détail d'une ligne : sans clé, la carte n'est pas créée, un
    message la remplace (« Carte indisponible dans cette version de l'app. »,
    fr/ar) ; la liste des arrêts proches, les horaires et « Je suis dans le
    bus » restent disponibles ; « Rechercher dans cette zone » est masqué ;
  - docs : `apps/mobile/README.md` (clé du build de développement, aussi dans
    `.env.local` ; paragraphe « Publier » remis dans la liste numérotée),
    `apps/mobile/.env.example`.
- **Limite** : dans un build de développement, la configuration lue par l'app
  vient du PC (`expo start`). Si la clé est dans le build mais pas dans
  `.env.local`, le message s'affiche à la place de la carte : on ne plante
  jamais, mais il faut ajouter la clé aux deux endroits.
- **Tests** : `appConfig.test.ts` (6 nouveaux tests), `src/config/maps.test.ts`
  (nouveau, 4 tests), écran Carte sans clé dans `screens.test.tsx`. Ils
  échouaient avant la correction (pas de refus pour preview, pas
  d'avertissement, pas d'indicateur, module absent).
- **Vérifié** avec `npx expo config` : preview sans clé refusé (message et
  commande), preview avec clé accepté, development sans clé averti, PC sans
  clé : `googleMapsConfigured` faux.
- **Fichiers** : `apps/mobile/app.config.ts`, `apps/mobile/src/config/maps.ts`
  (nouveau), `apps/mobile/src/config/maps.test.ts` (nouveau),
  `apps/mobile/src/config/appConfig.test.ts`, `apps/mobile/app/(tabs)/index.tsx`,
  `apps/mobile/app/lines/[id].tsx`, `apps/mobile/src/screens.test.tsx`,
  `apps/mobile/src/i18n/locales/fr.json`, `apps/mobile/src/i18n/locales/ar.json`,
  `apps/mobile/README.md`, `apps/mobile/.env.example`, `JOURNAL.md`.
- **À faire** : créer la clé Google Maps (README, « Publier sur Google
  Play », étape 1) et la déclarer dans les environnements `development`,
  `preview` et `production` d'EAS ; pour le build de développement, l'ajouter
  aussi dans `apps/mobile/.env.local`.

---

## Application web en ligne — adresses Vercel définitives (30/12/2026)

### Ce qui a été fait et pourquoi

- **Deux projets Vercel** déployés depuis `main` : `buslive-web` (Next.js,
  root `apps/web-frontend`) et `buslive-web-backend` (NestJS, root
  `apps/web-backend`, schéma poussé et données de démo réinsérées à chaque
  build).
- **Adresses** : https://buslive-web.vercel.app pour l'application et
  https://buslive-web-backend.vercel.app pour l'API. `buslive.vercel.app`
  n'était pas libre (sous-domaine `*.vercel.app` déjà pris par un autre
  compte) : le projet frontend a été **renommé** en `buslive-web`.
- **Renommer un projet Vercel ne renomme pas son alias** : l'ancienne adresse
  `buslive-web-frontend.vercel.app` restait attachée. Elle a été retirée du
  projet et `buslive-web.vercel.app` ajouté explicitement comme domaine.
- **`FRONTEND_URL` du backend** pointe maintenant sur la nouvelle adresse (les
  liens `/share/:token` l'utilisent) ; la variable est lue au démarrage de la
  fonction, donc le backend a été redéployé pour la prendre en compte.

### Comment le vérifier

- `https://buslive-web-backend.vercel.app/api/v1/health` répond `ok`.
- La page d'accueil de https://buslive-web.vercel.app liste les lignes et
  https://buslive-web.vercel.app/lines/1 affiche le détail ; connexion avec
  `demo@buslive.app` / `Demo1234`.
- Les comptes de démo : `demo@buslive.app` (ADMIN), `user@buslive.app` (USER).

### Fichiers

`README.md` (section « Démo en ligne »), `apps/web-frontend/README.md`,
`apps/web-backend/README.md`, `JOURNAL.md`.

---

## API web réparée sur Vercel — preset abandonné, bundle CommonJS (30/12/2026)

### Symptôme

Toutes les routes de l'API renvoyaient `500 FUNCTION_INVOCATION_FAILED`
(« A server error has occurred »), donc la connexion échouait et le navigateur
n'affichait qu'une erreur CORS.

### Causes réelles, dans l'ordre où elles ont été levées

1. **Deployment Protection** : les domaines `*-alpha-pixel-projects.vercel.app`
   sont protégés (302 vers `vercel.com/sso-api`). Les appels passeront
   désormais uniquement par les domaines publics.
2. **Preset « NestJS » inutilisable** : il génère sa propre entrée `listen()` et
   ignorait notre export (même un handler statique renvoyait 500). Remplacé par
   une fonction explicite `api/index.ts`.
3. **`framework: null` sans dossier de sortie** : le build échouait en
   `STATIC_BUILD_NO_OUT_DIR` ; d'où `apps/web-backend/public/robots.txt`.
4. **Catch-all non supporté hors Next.js** : `api/[...path].ts` ne couvrait
   qu'un segment (`^/api/([^/]+)$`), tout `/api/v1/…` tombait en 404. La
   fonction est devenue `api/index.ts`, et `vercel.json` réécrit
   `/api/(.*)` → `/api` (l'URL d'origine est conservée).
5. **Cause principale** : Nest 12 ne publie que de l'**ESM**
   (`@nestjs/common`, `core`, `config`, `jwt`, `platform-express`) et le
   runtime Vercel refuse `require()` d'un module ESM. `nest build` compile donc
   en CommonJS (métadonnées de décorateurs comprises), puis `build:serverless`
   (esbuild) regroupe tout dans `dist/serverless.bundle.js` en CJS ; `pg`,
   `@prisma/*` et `argon2` restent externes.
6. **CORS** : `CORS_ORIGINS` n'était pas défini, donc `origin: false` bloquait
   le navigateur. La variable est maintenant définie et le backend retombe sur
   `FRONTEND_URL` si elle est vide.

### Ce qui a permis de trouver la cause

Vercel masque les erreurs d'exécution derrière un 500 générique et ne donne que
les logs de build. La fonction attrape désormais son erreur de démarrage et la
renvoie en JSON (`BOOT_FAILED`, message, version de Node, début de pile) : c'est
ce qui a rendu le message `require() of ES Module … not supported` lisible.

### Comment le vérifier

- `https://buslive-web-backend.vercel.app/api/v1/health/live` → `{"status":"ok","database":true}`
- `GET /api/v1/network/lines` → liste JSON des lignes
- `POST /api/v1/auth/login` avec `demo@buslive.app` / `Demo1234` → 200 + tokens
- `https://buslive-web.vercel.app/login` → la connexion aboutit depuis le navigateur.

### Fichiers

`apps/web-backend/api/index.ts`, `apps/web-backend/src/serverless.ts`,
`apps/web-backend/src/app-server.ts`, `apps/web-backend/vercel.json`,
`apps/web-backend/package.json` (`build:serverless`, `build:vercel`),
`apps/web-backend/public/robots.txt`.
