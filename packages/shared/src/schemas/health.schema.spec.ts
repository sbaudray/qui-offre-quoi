import { describe, expect, it } from 'vitest';

import { healthResponseSchema } from './health.schema';

describe('healthResponseSchema', () => {
  it('accepts a healthy API and database status', () => {
    const result = healthResponseSchema.parse({ status: 'ok', db: 'up' });

    expect(result).toEqual({ status: 'ok', db: 'up' });
  });

  it('rejects a response when the database is down', () => {
    const result = healthResponseSchema.safeParse({ status: 'ok', db: 'down' });

    expect(result.success).toBe(false);
  });

  it('rejects a response that is missing the database status', () => {
    const result = healthResponseSchema.safeParse({ status: 'ok' });

    expect(result.success).toBe(false);
  });
});
