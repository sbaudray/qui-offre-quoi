import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { createMailAdapter } from './mail-adapter.factory.js';
import { MAIL_ADAPTER } from './mail-adapter.interface.js';
import { MailerService } from './mailer.service.js';

@Module({
  providers: [
    {
      provide: MAIL_ADAPTER,
      inject: [ConfigService],
      useFactory: createMailAdapter,
    },
    MailerService,
  ],
  exports: [MailerService],
})
export class MailerModule {}
