import type { IncomingMessage, ServerResponse } from 'node:http';

/**
 * Fonction serverless unique du backend web.
 *
 * Vercel ne gère le catch-all (`[...slug]`) que pour Next.js : pour un projet
 * Node classique, une route dynamique ne couvre qu'un seul segment. `vercel.json`
 * réécrit donc `/api/…` (toutes profondeurs) vers cette fonction.
 *
 * Nest 12 n'existe qu'en ESM et le runtime refuse `require()` d'un module ESM :
 * `build:serverless` produit `dist/serverless.bundle.js`, un bundle CommonJS qui
 * embarque Nest. On le charge ici ; toute erreur revient en JSON explicite.
 */
export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  try {
    // Le bundle n'existe qu'après `build:vercel` : il est donc chargé à l'exécution.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const bundled = require('../dist/serverless.bundle.js') as {
      default: (request: IncomingMessage, response: ServerResponse) => void;
    };
    bundled.default(req, res);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const stack =
      error instanceof Error ? error.stack?.split('\n').slice(0, 8).join('\n') : undefined;
    console.error('[serverless] bundle illisible', error);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader('content-type', 'application/json; charset=utf-8');
    }
    res.end(
      JSON.stringify({
        statusCode: 500,
        error: 'BOOT_FAILED',
        node: process.version,
        message: `Le backend n'a pas pu démarrer : ${message}`,
        stack,
      }),
    );
  }
}
