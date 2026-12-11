import { ConfigService } from '@nestjs/config';

import { ConsoleMailerAdapter } from './console-mailer.adapter.js';
import type { MailAdapter } from './mail-adapter.interface.js';
import { ResendMailerAdapter } from './resend-mailer.adapter.js';

export function createMailAdapter(config: ConfigService): MailAdapter {
  const provider = config.getOrThrow<'console' | 'resend'>('MAIL_PROVIDER');

  if (provider === 'resend') {
    return new ResendMailerAdapter(config.getOrThrow<string>('RESEND_API_KEY'));
  }

  return new ConsoleMailerAdapter();
}
