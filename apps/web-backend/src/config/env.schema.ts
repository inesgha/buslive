import { z } from 'zod';

/**
 * Variables d'environnement du backend web, validées au démarrage (zod).
 * Pas de PostGIS, pas de Socket.io : seulement PostgreSQL (Neon), JWT et CORS.
 */
export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),

  DATABASE_URL: z
    .string()
    .url()
    .refine((url) => url.startsWith('postgresql://') || url.startsWith('postgres://'), {
      message: 'DATABASE_URL doit être une URL PostgreSQL (postgresql://…).',
    }),

  // « http://a.tn,http://b.tn » → ['http://a.tn', 'http://b.tn']
  CORS_ORIGINS: z
    .string()
    .default('')
    .transform((value) =>
      value
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean),
    ),

  // JWT (générer avec : openssl rand -hex 32)
  JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET doit contenir au moins 32 caractères.'),
  JWT_ACCESS_TTL_SECONDS: z.coerce.number().int().positive().default(900),
  JWT_REFRESH_TTL_DAYS: z.coerce.number().int().positive().default(30),

  // URL publique de CE backend (liens/emails ultérieurs).
  PUBLIC_URL: z
    .string()
    .url()
    .default('http://localhost:3000')
    .transform((url) => url.replace(/\/+$/, '')),

  // URL publique du frontend web (pour les liens de partage). Par défaut = PUBLIC_URL.
  FRONTEND_URL: z
    .string()
    .url()
    .optional()
    .transform((url) => (url ? url.replace(/\/+$/, '') : '')),
});

export type Env = z.infer<typeof envSchema>;

export function validateEnv(raw: Record<string, unknown>): Env {
  const result = envSchema.safeParse(raw);
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `  - ${issue.path.join('.') || '(racine)'} : ${issue.message}`)
      .join('\n');
    throw new Error(`Configuration invalide (apps/web-backend/.env) :\n${details}`);
  }
  return result.data;
}
