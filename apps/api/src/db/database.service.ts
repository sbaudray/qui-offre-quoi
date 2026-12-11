import { Injectable, type OnApplicationShutdown } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Pool } from 'pg';

import { createDatabase, type Database, type DatabaseConnection } from './index.js';

@Injectable()
export class DatabaseService implements OnApplicationShutdown {
  private readonly connection: DatabaseConnection;

  constructor(configService: ConfigService) {
    const connectionString = configService.getOrThrow<string>('DATABASE_URL');
    this.connection = createDatabase(connectionString);
  }

  get db(): Database {
    return this.connection.db;
  }

  get pool(): Pool {
    return this.connection.pool;
  }

  async onApplicationShutdown(): Promise<void> {
    await this.connection.pool.end();
  }

  async isHealthy(): Promise<boolean> {
    try {
      await this.pool.query('SELECT 1');
      return true;
    } catch {
      return false;
    }
  }
}
