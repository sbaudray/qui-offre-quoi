import { describe, expect, it } from 'vitest';

import {
  acceptInvitationSchema,
  createFamilySchema,
  createInvitationSchema,
  displayNameSchema,
  emailSchema,
  magicLinkRequestSchema,
  verifyMagicLinkSchema,
} from './auth.schema';

describe('emailSchema', () => {
  it('trims and lowercases the email', () => {
    expect(emailSchema.parse('  Sophie.Dupont@Example.COM ')).toBe('sophie.dupont@example.com');
  });

  it('rejects an invalid email', () => {
    expect(emailSchema.safeParse('not-an-email').success).toBe(false);
  });
});

describe('displayNameSchema', () => {
  it('trims surrounding whitespace', () => {
    expect(displayNameSchema.parse('  Sophie  ')).toBe('Sophie');
  });

  it('rejects a display name shorter than 2 characters', () => {
    expect(displayNameSchema.safeParse(' A ').success).toBe(false);
  });

  it('accepts display names between 2 and 50 characters', () => {
    expect(displayNameSchema.safeParse('So').success).toBe(true);
    expect(displayNameSchema.safeParse('S'.repeat(50)).success).toBe(true);
  });

  it('rejects a display name longer than 50 characters', () => {
    expect(displayNameSchema.safeParse('S'.repeat(51)).success).toBe(false);
  });
});

describe('createFamilySchema', () => {
  it('trims the family name', () => {
    expect(createFamilySchema.parse({ name: '  Famille Dupont  ' })).toEqual({
      name: 'Famille Dupont',
    });
  });

  it('rejects a family name shorter than 2 characters', () => {
    expect(createFamilySchema.safeParse({ name: ' A ' }).success).toBe(false);
  });

  it('accepts family names between 2 and 80 characters', () => {
    expect(createFamilySchema.safeParse({ name: 'Fa' }).success).toBe(true);
    expect(createFamilySchema.safeParse({ name: 'F'.repeat(80) }).success).toBe(true);
  });

  it('rejects a family name longer than 80 characters', () => {
    expect(createFamilySchema.safeParse({ name: 'F'.repeat(81) }).success).toBe(false);
  });
});

describe('magicLinkRequestSchema', () => {
  it('normalizes the email', () => {
    expect(magicLinkRequestSchema.parse({ email: ' SOPHIE@EXAMPLE.COM ' })).toEqual({
      email: 'sophie@example.com',
    });
  });

  it('rejects a request without an email', () => {
    expect(magicLinkRequestSchema.safeParse({}).success).toBe(false);
  });
});

describe('verifyMagicLinkSchema', () => {
  it('requires a non-empty token', () => {
    expect(verifyMagicLinkSchema.safeParse({ token: 'abc123' }).success).toBe(true);
    expect(verifyMagicLinkSchema.safeParse({ token: '' }).success).toBe(false);
  });
});

describe('acceptInvitationSchema', () => {
  it('allows an existing user to accept without a display name', () => {
    expect(acceptInvitationSchema.parse({ token: 'abc123' })).toEqual({ token: 'abc123' });
  });

  it('validates a provided display name', () => {
    expect(
      acceptInvitationSchema.parse({ token: 'abc123', displayName: '  Sophie  ' }),
    ).toEqual({ token: 'abc123', displayName: 'Sophie' });
    expect(acceptInvitationSchema.safeParse({ token: 'abc123', displayName: 'S' }).success).toBe(
      false,
    );
  });
});

describe('createInvitationSchema', () => {
  it('normalizes the invited email', () => {
    expect(createInvitationSchema.parse({ email: ' Member@Example.com ' })).toEqual({
      email: 'member@example.com',
    });
  });
});
