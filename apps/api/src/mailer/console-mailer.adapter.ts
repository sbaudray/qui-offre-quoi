import { Injectable, Logger } from '@nestjs/common';

import type { MailAdapter, MailMessage } from './mail-adapter.interface.js';

@Injectable()
export class ConsoleMailerAdapter implements MailAdapter {
  private readonly logger = new Logger(ConsoleMailerAdapter.name);

  async sendMail(message: MailMessage): Promise<void> {
    this.logger.log(
      [
        'Console mail delivery',
        `From: ${message.from}`,
        `To: ${message.to}`,
        `Subject: ${message.subject}`,
        '',
        message.text,
      ].join('\n'),
    );
  }
}
