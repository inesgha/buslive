import { Body, Controller, Delete, Get, Param, Post, Query } from '@nestjs/common';

import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Public } from '../auth/decorators/public.decorator';
import { ZodValidationPipe } from '../common/validation/zod-validation.pipe';
import type { AuthenticatedUser } from '../auth/auth.types';
import { LiveService } from './live.service';
import { CreateSessionSchema, UpdatePositionsSchema } from './live.schemas';

@Controller('live')
export class LiveController {
  constructor(private readonly live: LiveService) {}

  @Post('sessions')
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(CreateSessionSchema)) body: unknown,
  ) {
    return this.live.createSession(user.id, body as never);
  }

  @Post('sessions/positions')
  positions(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(UpdatePositionsSchema)) body: unknown,
  ) {
    return this.live.updatePositions(user.id, body as never);
  }

  @Delete('sessions/:id')
  end(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.live.endSession(user.id, id);
  }

  @Get('sessions')
  mine(@CurrentUser() user: AuthenticatedUser) {
    return this.live.listMySessions(user.id);
  }

  @Public()
  @Get('share/:token')
  share(@Param('token') token: string) {
    return this.live.getSessionByToken(token);
  }

  @Public()
  @Get('lines/:id/vehicles')
  vehicles(@Param('id') id: string, @Query('since') since?: string) {
    void since; // le client interroge toutes les ~2s ; le serveur renvoie l'état complet.
    return this.live.getVehicles(id);
  }
}
