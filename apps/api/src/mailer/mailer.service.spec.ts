import { ConfigService } from '@nestjs/config';
import { beforeEach, describe, expect, it } from 'vitest';

import { createMailAdapter } from './mail-adapter.factory.js';
import type { MailAdapter, MailMessage } from './mail-adapter.interface.js';
import { ConsoleMailerAdapter } from './console-mailer.adapter.js';
import { MailerService } from './mailer.service.js';
import { ResendMailerAdapter } from './resend-mailer.adapter.js';

class RecordingMailAdapter implements MailAdapter {
  readonly messages: MailMessage[] = [];

  async sendMail(message: MailMessage): Promise<void> {
    this.messages.push(message);
  }
}

describe('MailerService', () => {
  let adapter: RecordingMailAdapter;
  let service: MailerService;

  beforeEach(() => {
    adapter = new RecordingMailAdapter();
    service = new MailerService(
      adapter,
      new ConfigService({
        MAIL_FROM: 'Wishlist <onboarding@resend.dev>',
        MAIL_SUBJECT_PREFIX: '[DEV] ',
      }),
    );
  });

  it('applies MAIL_FROM and MAIL_SUBJECT_PREFIX to magic-link emails', async () => {
    await service.sendMagicLinkEmail({
      to: 'sophie@example.com',
      url: 'http://localhost:5173/auth/verify?token=raw-token',
    });

    expect(adapter.messages).toHaveLength(1);
    expect(adapter.messages[0]).toMatchObject({
      from: 'Wishlist <onboarding@resend.dev>',
      to: 'sophie@example.com',
      subject: '[DEV] Connexion à Qui Offre Quoi',
    });
    expect(adapter.messages[0]?.text).toContain('http://localhost:5173/auth/verify?token=raw-token');
    expect(adapter.messages[0]?.text).toContain('connecter');
  });

  it('builds a French invitation email mentioning the family', async () => {
    await service.sendInvitationEmail({
      to: 'member@example.com',
      familyName: 'Famille Dupont',
      url: 'http://localhost:5173/invitation?token=invite-token',
    });

    expect(adapter.messages[0]?.subject).toBe('[DEV] Invitation à rejoindre Famille Dupont');
    expect(adapter.messages[0]?.text).toContain('Famille Dupont');
    expect(adapter.messages[0]?.text).toContain('http://localhost:5173/invitation?token=invite-token');
  });

  it('escapes user-supplied family names in the HTML body', async () => {
    await service.sendInvitationEmail({
      to: 'member@example.com',
      familyName: 'Famille <Dupont> & Cie',
      url: 'http://localhost:5173/invitation?token=invite-token',
    });

    expect(adapter.messages[0]?.html).toContain('Famille &lt;Dupont&gt; &amp; Cie');
    expect(adapter.messages[0]?.html).not.toContain('Famille <Dupont>');
  });
});

describe('createMailAdapter', () => {
  it('selects the console adapter for MAIL_PROVIDER=console', () => {
    const adapter = createMailAdapter(new ConfigService({ MAIL_PROVIDER: 'console' }));

    expect(adapter).toBeInstanceOf(ConsoleMailerAdapter);
  });

  it('selects the Resend adapter for MAIL_PROVIDER=resend', () => {
    const adapter = createMailAdapter(
      new ConfigService({ MAIL_PROVIDER: 'resend', RESEND_API_KEY: 're_test_key' }),
    );

    expect(adapter).toBeInstanceOf(ResendMailerAdapter);
  });
});
