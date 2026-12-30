import 'reflect-metadata';

import { API_PREFIX } from './constants';
import { createApp } from './app-server';

/**
 * Entrée du serveur local (`pnpm dev`, `pnpm start`).
 *
 * Sur Vercel, l'application est servie par la fonction `api/[...path].ts`, qui
 * réutilise `createApp()` : le preset NestJS de Vercel n'est pas utilisé
 * (voir `vercel.json`).
 */
async function bootstrap(): Promise<void> {
  const app = await createApp();
  const port = Number(process.env.PORT) || 3000;
  await app.listen(port, '0.0.0.0');
  console.log(`Web backend démarré sur http://localhost:${port}/${API_PREFIX}/v1`);
}

void bootstrap();
