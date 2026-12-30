import type { NextConfig } from 'next';

/**
 * Le navigateur appelle toujours des URL relatives (/api/v1/...).
 * En dev comme en production, Next proxie vers le backend NestJS afin
 * d'éviter tout problème de CORS ou de mixte http/https.
 * `NEXT_PUBLIC_API_URL` (si défini) permet d'appeler le backend directement
 * depuis le client (ex. deux projets Vercel séparés).
 */
const backendUrl = (process.env.BACKEND_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');

const nextConfig: NextConfig = {
  reactStrictMode: true,
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${backendUrl}/api/:path*` }];
  },
};

export default nextConfig;
