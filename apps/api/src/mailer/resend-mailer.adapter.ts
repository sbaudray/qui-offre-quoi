import { Injectable, Logger } from '@nestjs/common';
import {
  Resend,
  type CreateEmailOptions,
  type CreateEmailResponse,
} from 'resend';

import type { MailAdapter, MailMessage } from './mail-adapter.interface.js';

export interface ResendClient {
  emails: {
    send(payload: CreateEmailOptions): Promise<CreateEmailResponse>;
  };
}

@Injectable()
export class ResendMailerAdapter implements MailAdapter {
  private readonly logger = new Logger(ResendMailerAdapter.name);
  private readonly client: ResendClient;

  constructor(apiKey: string, client?: ResendClient) {
    this.client = client ?? new Resend(apiKey);
  }

  async sendMail(message: MailMessage): Promise<void> {
    const { error } = await this.client.emails.send({
      from: message.from,
      to: message.to,
      subject: message.subject,
      html: message.html,
      text: message.text,
    });

    if (error) {
      this.logger.error(
        `Resend delivery failed (${error.statusCode ?? 'unknown'}): ${error.message}`,
      );
      throw new Error('Failed to send email');
    }
  }
}
