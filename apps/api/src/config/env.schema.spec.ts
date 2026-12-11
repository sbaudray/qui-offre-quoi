import { describe, expect, it } from 'vitest';

import { envSchema } from './env.schema.js';

const baseEnv = {
  DATABASE_URL: 'postgresql://qoq:qoq@localhost:5432/qui_offre_quoi',
};

describe('envSchema mail configuration', () => {
  it('defaults to the console mail provider with self signup enabled', () => {
    const env = envSchema.parse(baseEnv);

    expect(env.MAIL_PROVIDER).toBe('console');
    expect(env.ALLOW_SELF_SIGNUP).toBe(true);
    expect(env.MAIL_SUBJECT_PREFIX).toBe('');
    expect(env.MAIL_FROM).toBeTruthy();
    expect(env.RESEND_API_KEY).toBeUndefined();
  });

  it('accepts the console provider without a Resend API key', () => {
    const result = envSchema.safeParse({ ...baseEnv, MAIL_PROVIDER: 'console' });

    expect(result.success).toBe(true);
  });

  it('rejects the resend provider when the API key is missing', () => {
    const result = envSchema.safeParse({ ...baseEnv, MAIL_PROVIDER: 'resend' });

    expect(result.success).toBe(false);
  });

  it('rejects the resend provider when the API key is empty', () => {
    const result = envSchema.safeParse({
      ...baseEnv,
      MAIL_PROVIDER: 'resend',
      RESEND_API_KEY: '   ',
    });

    expect(result.success).toBe(false);
  });

  it('accepts the resend provider with an API key', () => {
    const result = envSchema.safeParse({
      ...baseEnv,
      MAIL_PROVIDER: 'resend',
      RESEND_API_KEY: 're_test_key',
    });

    expect(result.success).toBe(true);
  });

  it('parses ALLOW_SELF_SIGNUP as a boolean string', () => {
    expect(envSchema.parse({ ...baseEnv, ALLOW_SELF_SIGNUP: 'false' }).ALLOW_SELF_SIGNUP).toBe(
      false,
    );
    expect(envSchema.parse({ ...baseEnv, ALLOW_SELF_SIGNUP: 'true' }).ALLOW_SELF_SIGNUP).toBe(true);
  });
});
