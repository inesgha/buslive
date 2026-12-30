import { Global, Module } from '@nestjs/common';

import { PrismaService } from './prisma.service';

/** Client Prisma disponible partout (global). */
@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
