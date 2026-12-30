import { Controller, Get, Param, Query } from '@nestjs/common';

import { Public } from '../auth/decorators/public.decorator';
import { NetworkService } from './network.service';

@Public()
@Controller('network')
export class NetworkController {
  constructor(private readonly network: NetworkService) {}

  @Get('governorates')
  governorates() {
    return this.network.listGovernorates();
  }

  @Get('lines')
  lines(@Query('governorateId') governorateId?: string, @Query('search') search?: string) {
    return this.network.listLines({ governorateId, search });
  }

  @Get('lines/:id')
  line(@Param('id') id: string) {
    return this.network.getLine(id);
  }

  @Get('stops')
  stops(@Query('governorateId') governorateId?: string) {
    return this.network.listStops(governorateId);
  }

  @Get('directions/:id/trips')
  trips(@Param('id') id: string, @Query('date') date?: string) {
    return this.network.getTrips(id, { date });
  }
}
