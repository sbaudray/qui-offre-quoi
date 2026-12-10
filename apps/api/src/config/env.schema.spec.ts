import { describe, expect, it } from 'vitest';

import { validateEnv } from './env.schema';

describe('validateEnv', () => {
  it('parses a valid environment and applies defaults', () => {
    const env = validateEnv({
      DATABASE_URL: 'postgresql://qoq:qoq@localhost:5432/qui_offre_quoi',
    });

    expect(env).toEqual({
      NODE_ENV: 'development',
      DATABASE_URL: 'postgresql://qoq:qoq@localhost:5432/qui_offre_quoi',
      PORT: 3000,
      WEB_ORIGIN: 'http://localhost:5173',
    });
  });

  it('coerces the PORT string from process.env into a number', () => {
    const env = validateEnv({
      DATABASE_URL: 'postgresql://qoq:qoq@localhost:5432/qui_offre_quoi',
      PORT: '4000',
    });

    expect(env.PORT).toBe(4000);
  });

  it('accepts a configured web origin and node environment', () => {
    const env = validateEnv({
      NODE_ENV: 'production',
      DATABASE_URL: 'postgres://qoq:qoq@db:5432/qui_offre_quoi',
      WEB_ORIGIN: 'https://qui-offre-quoi.example',
    });

    expect(env.NODE_ENV).toBe('production');
    expect(env.WEB_ORIGIN).toBe('https://qui-offre-quoi.example');
  });

  it('fails fast when DATABASE_URL is missing', () => {
    expect(() => validateEnv({})).toThrowError(/DATABASE_URL/);
  });

  it('fails fast when DATABASE_URL is not a PostgreSQL connection string', () => {
    expect(() => validateEnv({ DATABASE_URL: 'mysql://localhost:3306/qoq' })).toThrowError(
      /PostgreSQL/,
    );
  });

  it('fails fast when PORT is not an integer', () => {
    expect(() =>
      validateEnv({
        DATABASE_URL: 'postgresql://qoq:qoq@localhost:5432/qui_offre_quoi',
        PORT: 'not-a-port',
      }),
    ).toThrowError(/PORT/);
  });

  it('fails fast when NODE_ENV is unknown', () => {
    expect(() =>
      validateEnv({
        NODE_ENV: 'staging',
        DATABASE_URL: 'postgresql://qoq:qoq@localhost:5432/qui_offre_quoi',
      }),
    ).toThrowError(/NODE_ENV/);
  });
});
