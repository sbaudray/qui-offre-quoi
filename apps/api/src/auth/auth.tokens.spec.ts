import { describe, expect, it } from 'vitest';

import {
  MAGIC_LINK_TTL_MS,
  SESSION_TTL_MS,
  deriveDisplayName,
  generateToken,
  hashToken,
  isTokenExpired,
} from './auth.tokens.js';

describe('hashToken', () => {
  it('returns the SHA-256 hex digest of the raw token', () => {
    expect(hashToken('raw-token')).toBe(
      '34d328009b123fbbb0dc93f18b3e6de1ecf7b1a5783c33dff7ffe1926f09e943',
    );
  });
});

describe('generateToken', () => {
  it('creates a 32-byte random token and stores only its SHA-256 hash', () => {
    const token = generateToken();

    expect(token.raw).toMatch(/^[0-9a-f]{64}$/);
    expect(token.tokenHash).toMatch(/^[0-9a-f]{64}$/);
    expect(token.tokenHash).toBe(hashToken(token.raw));
    expect(token.tokenHash).not.toBe(token.raw);
  });

  it('generates a different token on every call', () => {
    expect(generateToken().raw).not.toBe(generateToken().raw);
  });
});

describe('isTokenExpired', () => {
  it('treats a token as expired at or after its expiry instant', () => {
    const now = new Date('2025-01-01T12:00:00.000Z');

    expect(isTokenExpired(new Date('2025-01-01T12:00:00.000Z'), now)).toBe(true);
    expect(isTokenExpired(new Date('2025-01-01T11:59:59.999Z'), now)).toBe(true);
    expect(isTokenExpired(new Date('2025-01-01T12:00:00.001Z'), now)).toBe(false);
  });
});

describe('token lifetimes', () => {
  it('uses a 15-minute magic-link lifetime and a 30-day session lifetime', () => {
    expect(MAGIC_LINK_TTL_MS).toBe(15 * 60 * 1000);
    expect(SESSION_TTL_MS).toBe(30 * 24 * 60 * 60 * 1000);
  });
});

describe('deriveDisplayName', () => {
  it('uses the email local part as the initial display name', () => {
    expect(deriveDisplayName('Sophie.Dupont@example.com')).toBe('sophie.dupont');
  });

  it('pads local parts shorter than two characters', () => {
    expect(deriveDisplayName('a@example.com')).toBe('a_');
  });

  it('clamps long local parts to 50 characters', () => {
    const localPart = 'a'.repeat(80);

    expect(deriveDisplayName(`${localPart}@example.com`)).toHaveLength(50);
  });

  it('falls back to a neutral name when no local part is available', () => {
    expect(deriveDisplayName('@example.com')).toBe('Membre');
  });
});
