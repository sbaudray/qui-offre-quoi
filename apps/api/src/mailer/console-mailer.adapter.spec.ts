import { Logger } from '@nestjs/common';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ConsoleMailerAdapter } from './console-mailer.adapter.js';

const message = {
  from: 'Wishlist <onboarding@resend.dev>',
  to: 'sophie@example.com',
  subject: '[DEV] Connexion à Qui Offre Quoi',
  html: '<p>Cliquez ici : http://localhost:5173/auth/verify?token=raw-token</p>',
  text: 'Cliquez ici : http://localhost:5173/auth/verify?token=raw-token',
};

describe('ConsoleMailerAdapter', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('logs the recipient, subject, sender, and message body', async () => {
    const log = vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    const adapter = new ConsoleMailerAdapter();

    await adapter.sendMail(message);

    const output = log.mock.calls.flat().join('\n');
    expect(output).toContain('sophie@example.com');
    expect(output).toContain('[DEV] Connexion à Qui Offre Quoi');
    expect(output).toContain('Wishlist <onboarding@resend.dev>');
    expect(output).toContain('http://localhost:5173/auth/verify?token=raw-token');
  });
});
