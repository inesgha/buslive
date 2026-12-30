import { Injectable, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaPg } from '@prisma/adapter-pg';

import type { Env } from '../config/env.schema';
import { PrismaClient } from '../generated/prisma/client';

/**
 * Client Prisma du backend web (Neon, Postgres standard).
 * Avec Prisma 7, la connexion passe par un « driver adapter » : ici le pilote
 * PostgreSQL officiel « pg », configuré avec DATABASE_URL.
 */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit {
  constructor(config: ConfigService<Env, true>) {
    super({
      adapter: new PrismaPg({ connectionString: config.get('DATABASE_URL', { infer: true }) }),
    });
  }

  async onModuleInit(): Promise<void> {
    // En serverless, une base injoignable au démarrage ne doit pas empêcher la
    // fonction de booter : la requête échouera avec un 500 explicite.
    try {
      await this.$connect();
    } catch (error) {
      console.error('[prisma] connexion initiale impossible', error);
    }
  }
}
