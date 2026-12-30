# BusLive — Backend web (NestJS + Prisma + Neon)

Port du backend pour le web, adapté à un déploiement serverless sur **Vercel**
avec **Neon** (PostgreSQL standard, sans PostGIS ni Socket.io). Le « temps réel »
est obtenu par rafraîchissement REST : les positions sont stockées en base à
chaque requête, aucune mémoire persistante n'est supposée entre deux appels.

## Développement local

```bash
cp apps/web-backend/.env.example apps/web-backend/.env
# Renseigner DATABASE_URL (Neon) et JWT_ACCESS_SECRET (>= 32 caractères)
pnpm build:shared
pnpm --filter @buslive/web-backend prisma:generate
pnpm --filter @buslive/web-backend prisma:push
pnpm --filter @buslive/web-backend db:seed
pnpm dev:web-backend
```

API disponible sur `http://localhost:3000/api/v1` :

| Route                                                                                                                                 | Description                                        |
| ------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| `GET /api/v1/health`, `GET /api/v1/health/live`                                                                                       | Santé de l'API et de la base                       |
| `POST /api/v1/auth/login\|refresh\|logout\|logout-all`, `POST /api/v1/auth/me`                                                        | Authentification JWT + refresh opaque              |
| `GET /api/v1/users/me`, `PATCH /api/v1/users/me`, `POST /api/v1/users/me/password`                                                    | Profil                                             |
| `GET /api/v1/network/governorates\|lines\|stops`, `GET /api/v1/network/lines/:id`, `GET /api/v1/network/directions/:id/trips`         | Réseau et horaires                                 |
| `POST /api/v1/live/sessions`, `POST /api/v1/live/sessions/positions`, `DELETE /api/v1/live/sessions/:id`, `GET /api/v1/live/sessions` | Partage de position (connecté)                     |
| `GET /api/v1/live/share/:token`, `GET /api/v1/live/lines/:id/vehicles`                                                                | Lecture publique (bus en direct + lien de partage) |
| `GET /api/v1/reports`, `POST /api/v1/reports`, `POST /api/v1/reports/vote`                                                            | Signalements et votes pondérés                     |

Comptes de démonstration créés par le seed : `demo@buslive.app` (ADMIN) et
`user@buslive.app` (USER), mot de passe `Demo1234`.

## Déploiement Vercel

Déploiement de référence (projet `buslive-web-backend`), servi sur
**https://buslive-web-backend.vercel.app** :

- **Root Directory** : `apps/web-backend`
- **Framework Preset** : NestJS (détecté automatiquement). Vercel compile
  `src/main.ts` en **une seule fonction serverless** et lui envoie toutes les
  requêtes : pas de handler `api/` ni de `serverless-http` à maintenir.
  ⚠️ `src/main.ts` doit importer `@nestjs/core` directement — la détection de
  Vercel cherche cet import littéral dans le point d'entrée.
- **Build Command** :
  `cd ../.. && pnpm build:shared && pnpm --filter @buslive/web-backend exec prisma db push && pnpm --filter @buslive/web-backend run db:seed`
  (le paquet `@buslive/shared` est compilé avant ; `db push` et le seed sont
  idempotents, ils resynchronisent le schéma et les données de démo à chaque
  déploiement).
- **Node.js** : 22.x (`engines` du `package.json`).
- Variables d'environnement : `DATABASE_URL`, `JWT_ACCESS_SECRET`, `PUBLIC_URL`,
  `FRONTEND_URL` (URL du frontend pour les liens `/share/:token`, en production
  `https://buslive-web.vercel.app`), et `CORS_ORIGINS` seulement si le
  navigateur appelle l'API directement. `FRONTEND_URL` est lue au démarrage de
  la fonction : un redéploiement est nécessaire pour qu'une nouvelle valeur
  prenne effet.
- Le `postinstall` lance `prisma generate` : le client Prisma est généré dans
  `src/generated/prisma` et ignoré par Git.
- `GET /api/v1/health` sert de sonde (préfixe global `api/v1`).

Le CLI Prisma a besoin d'accéder à `binaries.prisma.sh` : en local (réseau
restreint), préférer `pnpm --filter @buslive/web-backend prisma:push` depuis une
machine connectée, ou laisser le Build Command ci-dessus le faire à distance.

⚠️ **Deployment Protection** : par défaut, Vercel protège les URL `*.vercel.app`
(Vercel Authentication). Tant qu'elle est active, le frontend ne peut pas
atteindre l'API en server-side. La désactiver (Project → Settings → Deployment
Protection) ou utiliser un domaine personnalisé.
