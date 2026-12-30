import { Body, Controller, Get, Post, Query } from '@nestjs/common';

import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Public } from '../auth/decorators/public.decorator';
import { ZodValidationPipe } from '../common/validation/zod-validation.pipe';
import type { AuthenticatedUser } from '../auth/auth.types';
import { ReportsService } from './reports.service';
import { CreateReportSchema, VoteSchema } from './reports.schemas';

@Controller('reports')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Post()
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(CreateReportSchema)) body: unknown,
  ) {
    return this.reports.createReport(user.id, body as never);
  }

  @Public()
  @Get()
  list(
    @CurrentUser() user: AuthenticatedUser | undefined,
    @Query('lineId') lineId?: string,
    @Query('stopId') stopId?: string,
    @Query('directionId') directionId?: string,
  ) {
    return this.reports.listReports({ lineId, stopId, directionId, userId: user?.id });
  }

  @Post('vote')
  vote(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(VoteSchema)) body: { reportId: string; value: 'CONFIRM' | 'DENY' },
  ) {
    return this.reports.vote(user.id, body.reportId, body.value);
  }
}
