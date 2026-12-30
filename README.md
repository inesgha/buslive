# BusLive

Savoir où est son bus en temps réel, grâce aux autres passagers.

BusLive est une application de transport en commun pour la Tunisie. Un passager
dans le bus partage sa position, qui devient la position du bus pour tout le
monde. Les passagers peuvent aussi signaler un bus qui n'est pas venu, un bus
plein, un retard, etc. Lancement à Mahdia et Ksour Essef.

## Démo en ligne

| Application      | URL                                                  |
| ---------------- | ---------------------------------------------------- |
| Web (Next.js)    | https://buslive-web.vercel.app                       |
| API web (NestJS) | https://buslive-web-backend.vercel.app/api/v1/health |

Comptes du seed : `demo@buslive.app` (ADMIN) et `user@buslive.app` (USER),
mot de passe `Demo1234`. Les deux projets Vercel se déploient depuis `main`
(root directories `apps/web-frontend` et `apps/web-backend`).

## Structure

```
apps/
  api/           API NestJS + Prisma + PostGIS + Socket.io
  web-backend/   API web NestJS + Prisma + Neon (serverless Vercel)
  web-frontend/  Application web Next.js (bus en direct, partage, signalements)
  mobile/        App React Native (Expo)
  admin/         Tableau de bord React + Vite
packages/
  shared/    Types et schémas zod partagés
docker/      Scripts d'initialisation de la base (développement)
deploy/      Production : images Docker, Caddy, Compose, sauvegardes
docs/        Documentation (architecture, déploiement, sécurité, GTFS)
.github/     Intégration continue et Dependabot
```

Détails dans [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). Historique des
étapes dans [JOURNAL.md](JOURNAL.md). Mise en production :
[docs/DEPLOIEMENT.md](docs/DEPLOIEMENT.md) ; sécurité, vie privée et test de
charge : [docs/SECURITE.md](docs/SECURITE.md) ; import des vraies lignes :
[docs/gtfs/README.md](docs/gtfs/README.md).

## Prérequis

- **Node.js 22.18 ou plus** ; version de référence dans `.nvmrc` (22.19.0, la
  même en CI et dans les images Docker)
- **Corepack** (fourni avec Node) pour pnpm
- **Docker Desktop** (PostgreSQL + PostGIS)
- **Git**

## Installation

1. Activer pnpm (une seule fois par poste). La version utilisée est figée dans
   le champ `packageManager` du `package.json`.

   ```powershell
   # Windows sans droits administrateur (PowerShell) : raccourcis dans le dossier npm de l'utilisateur
   corepack enable pnpm --install-directory "$env:APPDATA\npm"
   ```

   ```bash
   # macOS / Linux, ou Windows en administrateur
   corepack enable
   ```

2. Installer les dépendances (cette commande installe aussi le hook git
   pre-commit) :

   ```bash
   pnpm install
   ```

3. Créer les fichiers d'environnement, puis y mettre **le même mot de passe**
   (`POSTGRES_PASSWORD` dans `.env`, et dans `DATABASE_URL` de `apps/api/.env`) :

   ```bash
   # bash / Git Bash
   cp .env.example .env
   cp apps/api/.env.example apps/api/.env
   ```

   ```powershell
   # PowerShell
   Copy-Item .env.example .env
   Copy-Item apps/api/.env.example apps/api/.env
   ```

4. Démarrer la base de données, appliquer les migrations et insérer les données
   initiales (gouvernorats + réseau de démonstration de Mahdia et Ksour Essef) :

   ```bash
   pnpm db:up
   pnpm --filter @buslive/api prisma:deploy
   pnpm --filter @buslive/api db:seed
   ```

   ⚠️ Les lignes et horaires de démonstration sont **inventés** (voir
   `apps/api/prisma/seed/data/mahdia-demo.ts`).

   La base (port 5432) et Adminer (8080) n'écoutent que sur ce PC (`127.0.0.1`) :
   un autre appareil du Wi-Fi ne peut pas s'y connecter. Le téléphone n'en a
   pas besoin : il parle à l'API (port 3000), qui, elle, écoute sur le réseau.

5. Lancer l'API :

   ```bash
   pnpm dev:api
   ```

   - Santé : <http://localhost:3000/api/v1/health>
   - Santé de la base : <http://localhost:3000/api/v1/health/ready>
   - Documentation Swagger : <http://localhost:3000/api/docs>
   - Notifications push : tant que Firebase n'est pas configuré
     (`PUSH_PROVIDER=log`), elles s'affichent dans la console de l'API et dans
     l'onglet Alertes de l'app. Mise en place de Firebase :
     [apps/mobile/README.md](apps/mobile/README.md#notifications-push-firebase-cloud-messaging).
   - Emails : en développement (`EMAIL_PROVIDER=log`), aucun email ne part.
     L'email complet, avec le lien de confirmation de l'adresse, s'affiche dans
     la console de l'API (`Email à … — …`). Le lien commence par `PUBLIC_URL`
     (`http://localhost:3000`) : l'ouvrir sur le PC, puis toucher « J'ai
     confirmé mon adresse » dans le Profil de l'app. Envoi réel par Brevo :
     [docs/DEPLOIEMENT.md](docs/DEPLOIEMENT.md#emails-brevo).

6. Lancer l'app mobile sur un téléphone Android avec Expo Go (dans un second
   terminal). La configuration à faire une seule fois (adresse IP du PC,
   pare-feu Windows) est décrite dans [apps/mobile/README.md](apps/mobile/README.md).

   ```bash
   pnpm dev:mobile    # puis scanner le QR code avec Expo Go
   ```

7. Tableau de bord admin (modération). Commence par donner le rôle ADMIN à ton
   compte, créé dans l'app :

   ```bash
   pnpm --filter @buslive/api user:role ton-email@exemple.tn ADMIN
   pnpm dev:admin     # http://localhost:5173
   ```

   Détails : [apps/admin/README.md](apps/admin/README.md).

## Commandes utiles

| Commande               | Effet                                                  |
| ---------------------- | ------------------------------------------------------ |
| `pnpm build`           | Compile les packages                                   |
| `pnpm typecheck`       | Vérifie les types TypeScript                           |
| `pnpm test`            | Lance les tests unitaires Jest                         |
| `pnpm test:e2e`        | Lance les tests de bout en bout (base démarrée)        |
| `pnpm test:coverage`   | Couverture avec seuils (shared, et e2e de l'API)       |
| `pnpm dev:api`         | Lance l'API avec rechargement automatique              |
| `pnpm dev:mobile`      | Lance l'app mobile (Expo, QR code pour Expo Go)        |
| `pnpm dev:admin`       | Lance le tableau de bord admin (Vite, port 5173)       |
| `pnpm dev:web-backend` | Lance l'API web NestJS (port 3000)                     |
| `pnpm dev:web`         | Lance l'application web Next.js (port 3001)            |
| `pnpm lint`            | Analyse le code avec ESLint (`lint:fix` pour corriger) |
| `pnpm format`          | Formate le code avec Prettier                          |
| `pnpm db:up`           | Démarre PostgreSQL + PostGIS                           |
| `pnpm db:psql`         | Ouvre une console SQL                                  |
| `pnpm db:logs`         | Affiche les logs de la base                            |
| `pnpm db:down`         | Arrête les conteneurs (les données sont conservées)    |

Interface web de la base (optionnelle) :
`docker compose --profile tools up -d` puis <http://localhost:8080>
(serveur `db`, identifiants du fichier `.env`).

## Intégration continue

À chaque push sur `main` et à chaque pull request, GitHub Actions
(`.github/workflows/ci.yml`) vérifie le format, ESLint, les types, les tests
unitaires, la couverture, les builds, l'assemblage de l'app mobile, les
migrations (aucun écart avec `schema.prisma`), le seed et les tests e2e sur une
base PostGIS jetable (`postgis/postgis:17-3.7`, la même qu'en développement et
en production ; ses versions de Debian, PostgreSQL et PostGIS sont affichées
dans le journal). Elle construit aussi les images Docker de production,
valide le Compose de production (avec `deploy/.env.production.example`) et le
`Caddyfile`, et teste les sauvegardes de bout en bout avec une clé jetable
(`deploy/test-backup.sh` : sauvegarde chiffrée, restauration dans une base vide,
mêmes données). Aucun secret n'est utilisé et rien n'est déployé
automatiquement. Dependabot propose les mises à jour chaque semaine.

## Avant chaque commit

Le hook Husky lance automatiquement ESLint et Prettier sur les fichiers indexés.
Si ESLint trouve une erreur qu'il ne sait pas corriger, le commit est refusé.
