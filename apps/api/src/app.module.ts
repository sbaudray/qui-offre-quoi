import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

import { envSchema } from './config/env.schema.js';
import { AuthModule } from './auth/auth.module.js';
import { DatabaseModule } from './db/database.module.js';
import { HealthModule } from './health/health.module.js';
import { MailerModule } from './mailer/mailer.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validationSchema: envSchema,
      envFilePath: ['.env.local', '.env', '../../.env.local', '../../.env'],
    }),
    DatabaseModule,
    HealthModule,
    MailerModule,
    AuthModule,
  ],
})
export class AppModule {}
