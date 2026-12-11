import { createHash, randomBytes } from 'node:crypto';

export const MAGIC_LINK_TTL_MS = 15 * 60 * 1000;
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

const DISPLAY_NAME_MIN_LENGTH = 2;
const DISPLAY_NAME_MAX_LENGTH = 50;
const FALLBACK_DISPLAY_NAME = 'Membre';

export interface GeneratedToken {
  raw: string;
  tokenHash: string;
}

export function hashToken(raw: string): string {
  return createHash('sha256').update(raw).digest('hex');
}

export function generateToken(): GeneratedToken {
  const raw = randomBytes(32).toString('hex');

  return { raw, tokenHash: hashToken(raw) };
}

export function isTokenExpired(expiresAt: Date, now: Date = new Date()): boolean {
  return expiresAt.getTime() <= now.getTime();
}

export function deriveDisplayName(email: string): string {
  const localPart = email.trim().toLowerCase().split('@')[0] ?? '';

  if (localPart.length === 0) {
    return FALLBACK_DISPLAY_NAME;
  }

  return localPart.slice(0, DISPLAY_NAME_MAX_LENGTH).padEnd(DISPLAY_NAME_MIN_LENGTH, '_');
}
