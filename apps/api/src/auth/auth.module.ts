import { Module } from '@nestjs/common';

import { MailerModule } from '../mailer/mailer.module.js';
import { AuthController } from './auth.controller.js';
import { AuthGuard } from './auth.guard.js';
import { AUTH_REPOSITORY, AuthRepository } from './auth.repository.js';
import { AuthService } from './auth.service.js';

@Module({
  imports: [MailerModule],
  controllers: [AuthController],
  providers: [
    AuthService,
    AuthGuard,
    { provide: AUTH_REPOSITORY, useClass: AuthRepository },
  ],
  exports: [AuthService, AuthGuard],
})
export class AuthModule {}
