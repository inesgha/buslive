import { Module } from '@nestjs/common';

import { PrismaModule } from '../prisma/prisma.module';
import { NetworkModule } from '../network/network.module';
import { LiveController } from './live.controller';
import { LiveService } from './live.service';

@Module({
  imports: [PrismaModule, NetworkModule],
  controllers: [LiveController],
  providers: [LiveService],
  exports: [LiveService],
})
export class LiveModule {}
