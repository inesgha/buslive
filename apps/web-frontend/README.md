# BusLive — Application web (Next.js)

Interface web pour suivre les bus en direct à Mahdia et Ksour Essef, partager
sa position depuis le bus et signaler les problèmes à la communauté.

## Fonctionnalités

- **Accueil** : carte du réseau, recherche de lignes, nombre de bus en direct,
  derniers signalements, état de la base.
- **Fiche ligne** (`/lines/:id`) : tracé Leaflet, arrêts et minutes depuis le
  terminus, sens de circulation, prochains départs du jour, bus en direct
  (rafraîchis toutes les 3 s), signalements de la ligne.
- **Partage** (`/share`) : géolocalisation du navigateur (`watchPosition`),
  envoi par lots respectant les règles de `@buslive/shared` (précision,
  distance au tracé, intervalle minimal), lien public copiable, arrêt du
  partage et historique.
- **Lien public** (`/share/:token`) : position du bus sur le tracé, sans
  authentification, mise à jour automatique.
- **Signalements** (`/reports`) : création d'alerte (type, ligne, arrêt,
  retard), votes Confirmer / Non pondérés par la confiance.
- **Connexion** (`/login`) : email/mot de passe, rafraîchissement automatique
  du jeton d'accès.

## Développement local

```bash
cp apps/web-frontend/.env.example apps/web-frontend/.env
pnpm dev:web-backend   # dans un terminal (port 3000)
pnpm dev:web           # dans un autre (port 3001)
```

Le navigateur appelle uniquement `/api/v1/...` : `next.config.ts` proxie ces
requêtes vers `BACKEND_URL` (par défaut `http://127.0.0.1:3000`), ce qui évite
les problèmes de CORS. Si le backend n'est pas démarré, l'application affiche
un **aperçu hors ligne** du réseau de démonstration (lignes et tracés seulement,
aucune donnée live simulée).

## Déploiement Vercel

- **Root Directory** : `apps/web-frontend`
- **Framework Preset** : Next.js
- **Build Command** :
  `cd ../.. && pnpm build:shared && pnpm --filter @buslive/web-frontend run build`
- `BACKEND_URL` : URL du backend Vercel (ex.
  `https://buslive-web-backend.vercel.app`) ou `NEXT_PUBLIC_API_URL` pour un
  appel direct depuis le navigateur (dans ce cas renseigner `CORS_ORIGINS` côté
  backend).
- Sans `NEXT_PUBLIC_API_URL`, le navigateur appelle `/api/v1/...` en relatif et
  le rewrite de `next.config.ts` proxie vers `BACKEND_URL` (pas de CORS).
  ⚠️ Ce proxy est server-side : si le projet backend garde la _Deployment
  Protection_ Vercel, il reçoit un 401 — la désactiver ou utiliser un domaine
  personnalisé.

Déploiement en production : projet Vercel `buslive-web`, servi sur
**https://buslive-web.vercel.app**. Renommer le projet Vercel change son URL
`*.vercel.app` ; l'ancienne adresse doit alors être ré-ajoutée comme domaine du
projet (sinon seul `<projet>-<équipe>.vercel.app` répond).
