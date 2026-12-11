import { Logger } from '@nestjs/common';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ResendMailerAdapter, type ResendClient } from './resend-mailer.adapter.js';

const message = {
  from: 'Wishlist <onboarding@resend.dev>',
  to: 'sophie@example.com',
  subject: '[DEV] Connexion à Qui Offre Quoi',
  html: '<p>Cliquez ici : http://localhost:5173/auth/verify?token=raw-token</p>',
  text: 'Cliquez ici : http://localhost:5173/auth/verify?token=raw-token',
};

function createClient(send: ResendClient['emails']['send']): ResendClient {
  return { emails: { send } };
}

describe('ResendMailerAdapter', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('sends the message through the Resend client', async () => {
    const send = vi.fn().mockResolvedValue({
      data: { id: 'email_123' },
      error: null,
      headers: null,
    });
    const adapter = new ResendMailerAdapter('re_test_key', createClient(send));

    await adapter.sendMail(message);

    expect(send).toHaveBeenCalledWith({
      from: message.from,
      to: message.to,
      subject: message.subject,
      html: message.html,
      text: message.text,
    });
  });

  it('does not log raw links on successful delivery', async () => {
    const log = vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    const error = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const adapter = new ResendMailerAdapter(
      're_test_key',
      createClient(
        vi.fn().mockResolvedValue({ data: { id: 'email_123' }, error: null, headers: null }),
      ),
    );

    await adapter.sendMail(message);

    const output = [...log.mock.calls, ...error.mock.calls].flat().join('\n');
    expect(output).not.toContain('raw-token');
    expect(output).not.toContain('http://localhost:5173');
  });

  it('throws without logging raw links when Resend returns an error', async () => {
    const log = vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    const error = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const adapter = new ResendMailerAdapter(
      're_test_key',
      createClient(
        vi.fn().mockResolvedValue({
          data: null,
          error: { message: 'Invalid API key', name: 'invalid_api_key', statusCode: 401 },
          headers: null,
        }),
      ),
    );

    await expect(adapter.sendMail(message)).rejects.toThrow('Failed to send email');

    const output = [...log.mock.calls, ...error.mock.calls].flat().join('\n');
    expect(output).toContain('Invalid API key');
    expect(output).not.toContain('raw-token');
    expect(output).not.toContain('http://localhost:5173');
  });
});
