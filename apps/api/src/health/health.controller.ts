import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';

import { DatabaseService } from '../db/database.service.js';

interface HealthResponse {
  status: 'ok';
  db: 'up';
}

@Controller('health')
export class HealthController {
  constructor(private readonly database: DatabaseService) {}

  @Get()
  async check(): Promise<HealthResponse> {
    if (!(await this.database.isHealthy())) {
      throw new ServiceUnavailableException({ status: 'error', db: 'down' });
    }

    return { status: 'ok', db: 'up' };
  }
}
