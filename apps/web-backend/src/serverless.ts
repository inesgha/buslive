import type { Request, Response } from 'express';

import { getExpressHandler } from './app-server';

/**
 * Point d'entrée serverless : reçoit la requête réécrite par `vercel.json`
 * (`/api/…` → la fonction) et la confie à Nest via l'adaptateur Express.
 *
 * Ce fichier est compilé par `nest build`, puis regroupé en CommonJS par
 * `build:serverless` : Nest 12 ne publie que de l'ESM, or le runtime Vercel
 * refuse `require()` d'un module ESM. Le bundle ramène tout en CJS.
 */
export default async function handler(req: Request, res: Response): Promise<void> {
  try {
    const express = await getExpressHandler();
    express(req, res);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const stack =
      error instanceof Error ? error.stack?.split('\n').slice(0, 8).join('\n') : undefined;
    console.error('[serverless] démarrage impossible', error);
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
