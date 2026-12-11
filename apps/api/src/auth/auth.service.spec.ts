import { ConfigService } from '@nestjs/config';
import { UnauthorizedException } from '@nestjs/common';
import { beforeEach, describe, expect, it } from 'vitest';

import type { FamilyRole } from '@qui-offre-quoi/shared';

import type { MailAdapter, MailMessage } from '../mailer/mail-adapter.interface.js';
import { MailerService } from '../mailer/mailer.service.js';
import type {
  AuthRepositoryPort,
  FamilyMembershipSummary,
  SessionRecord,
  UserRecord,
} from './auth.repository.js';
import { AuthService } from './auth.service.js';
import { SESSION_TTL_MS, hashToken } from './auth.tokens.js';

class RecordingMailAdapter implements MailAdapter {
  readonly messages: MailMessage[] = [];

  async sendMail(message: MailMessage): Promise<void> {
    this.messages.push(message);
  }
}

interface FakeMagicLink {
  email: string;
  tokenHash: string;
  expiresAt: Date;
  usedAt: Date | null;
}

class FakeAuthRepository implements AuthRepositoryPort {
  readonly users = new Map<string, UserRecord>();
  readonly magicLinks = new Map<string, FakeMagicLink>();
  readonly sessions = new Map<string, SessionRecord>();
  readonly families = new Map<string, FamilyMembershipSummary[]>();
  private sequence = 0;

  async findUserByEmail(email: string): Promise<UserRecord | undefined> {
    return [...this.users.values()].find((user) => user.email === email);
  }

  async findUserById(userId: string): Promise<UserRecord | undefined> {
    return this.users.get(userId);
  }

  async createUser(input: {
    email: string;
    displayName: string;
    needsProfileSetup: boolean;
  }): Promise<UserRecord> {
    const user: UserRecord = {
      id: `user-${++this.sequence}`,
      email: input.email,
      displayName: input.displayName,
      needsProfileSetup: input.needsProfileSetup,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.users.set(user.id, user);
    return user;
  }

  async updateUserDisplayName(userId: string, displayName: string): Promise<UserRecord | undefined> {
    const user = this.users.get(userId);
    if (!user) {
      return undefined;
    }

    const updated: UserRecord = {
      ...user,
      displayName,
      needsProfileSetup: false,
      updatedAt: new Date(),
    };
    this.users.set(userId, updated);
    return updated;
  }

  async insertMagicLinkToken(input: {
    email: string;
    tokenHash: string;
    expiresAt: Date;
  }): Promise<void> {
    this.magicLinks.set(input.tokenHash, {
      email: input.email,
      tokenHash: input.tokenHash,
      expiresAt: input.expiresAt,
      usedAt: null,
    });
  }

  async consumeMagicLinkToken(
    tokenHash: string,
    now: Date,
  ): Promise<{ email: string } | undefined> {
    const token = this.magicLinks.get(tokenHash);
    if (!token || token.usedAt !== null || token.expiresAt.getTime() <= now.getTime()) {
      return undefined;
    }

    token.usedAt = now;
    return { email: token.email };
  }

  async createSession(input: {
    userId: string;
    tokenHash: string;
    expiresAt: Date;
  }): Promise<void> {
    this.sessions.set(input.tokenHash, {
      id: `session-${++this.sequence}`,
      userId: input.userId,
      tokenHash: input.tokenHash,
      expiresAt: input.expiresAt,
      createdAt: new Date(),
    });
  }

  async findSessionUser(
    tokenHash: string,
    now: Date,
  ): Promise<{ sessionId: string; user: UserRecord } | undefined> {
    const session = this.sessions.get(tokenHash);
    if (!session || session.expiresAt.getTime() <= now.getTime()) {
      return undefined;
    }

    const user = this.users.get(session.userId);
    return user ? { sessionId: session.id, user } : undefined;
  }

  async deleteSession(sessionId: string): Promise<void> {
    for (const [tokenHash, session] of this.sessions) {
      if (session.id === sessionId) {
        this.sessions.delete(tokenHash);
      }
    }
  }

  async listFamiliesForUser(userId: string): Promise<FamilyMembershipSummary[]> {
    return this.families.get(userId) ?? [];
  }

  addFamily(userId: string, membership: FamilyMembershipSummary): void {
    this.families.set(userId, [...(this.families.get(userId) ?? []), membership]);
  }
}

function createConfig(overrides: Record<string, unknown> = {}): ConfigService {
  return new ConfigService({
    WEB_ORIGIN: 'http://localhost:5173',
    ALLOW_SELF_SIGNUP: true,
    MAIL_FROM: 'Wishlist <onboarding@resend.dev>',
    MAIL_SUBJECT_PREFIX: '',
    ...overrides,
  });
}

describe('AuthService', () => {
  let repository: FakeAuthRepository;
  let adapter: RecordingMailAdapter;
  let config: ConfigService;
  let service: AuthService;

  beforeEach(() => {
    repository = new FakeAuthRepository();
    adapter = new RecordingMailAdapter();
    config = createConfig();
    service = new AuthService(
      repository,
      new MailerService(adapter, config),
      config,
    );
  });

  describe('requestMagicLink', () => {
    it('stores only the SHA-256 hash of the emailed token', async () => {
      await repository.createUser({
        email: 'sophie@example.com',
        displayName: 'Sophie',
        needsProfileSetup: false,
      });

      const result = await service.requestMagicLink('sophie@example.com');

      expect(result).toEqual({ sent: true });
      expect(adapter.messages).toHaveLength(1);

      const body = adapter.messages[0]?.text ?? '';
      const rawToken = new URL(extractUrl(body)).searchParams.get('token');
      expect(rawToken).toBeTruthy();

      const stored = repository.magicLinks.get(hashToken(rawToken ?? ''));
      expect(stored?.email).toBe('sophie@example.com');
      expect(repository.magicLinks.has(rawToken ?? '')).toBe(false);
      expect(stored?.expiresAt.getTime()).toBeGreaterThan(Date.now());
    });

    it('creates a token for an unknown email when self-signup is allowed', async () => {
      await service.requestMagicLink('nouveau@example.com');

      expect(repository.magicLinks.size).toBe(1);
      expect(adapter.messages).toHaveLength(1);
    });

    it('silently ignores unknown emails when self-signup is disabled', async () => {
      const restricted = new AuthService(
        repository,
        new MailerService(adapter, createConfig({ ALLOW_SELF_SIGNUP: false })),
        createConfig({ ALLOW_SELF_SIGNUP: false }),
      );

      const result = await restricted.requestMagicLink('inconnu@example.com');

      expect(result).toEqual({ sent: true });
      expect(repository.magicLinks.size).toBe(0);
      expect(adapter.messages).toHaveLength(0);
    });
  });

  describe('verifyMagicLink', () => {
    it('consumes the token, creates the user from the email local part, and issues a session', async () => {
      await service.requestMagicLink('A@example.com');
      const rawToken = extractToken(adapter.messages[0]);

      const before = Date.now();
      const result = await service.verifyMagicLink(rawToken);

      expect(result.user.email).toBe('a@example.com');
      expect(result.user.displayName).toBe('a_');
      expect(result.user.needsProfileSetup).toBe(true);
      expect(result.needsProfileSetup).toBe(true);
      expect(result.families).toEqual([]);

      const session = repository.sessions.get(hashToken(result.sessionToken));
      expect(session).toBeDefined();
      expect(repository.sessions.has(result.sessionToken)).toBe(false);
      expect(session?.expiresAt.getTime()).toBeGreaterThanOrEqual(before + SESSION_TTL_MS);
    });

    it('rejects an already-used token', async () => {
      await service.requestMagicLink('sophie@example.com');
      const rawToken = extractToken(adapter.messages[0]);

      await service.verifyMagicLink(rawToken);

      await expect(service.verifyMagicLink(rawToken)).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('rejects an expired token', async () => {
      const tokenHash = hashToken('expired-token');
      await repository.insertMagicLinkToken({
        email: 'sophie@example.com',
        tokenHash,
        expiresAt: new Date(Date.now() - 1000),
      });

      await expect(service.verifyMagicLink('expired-token')).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
    });

    it('reuses the existing user instead of creating a duplicate', async () => {
      const existing = await repository.createUser({
        email: 'sophie@example.com',
        displayName: 'Sophie',
        needsProfileSetup: false,
      });
      await service.requestMagicLink('sophie@example.com');

      const result = await service.verifyMagicLink(extractToken(adapter.messages[0]));

      expect(result.user.id).toBe(existing.id);
      expect(result.needsProfileSetup).toBe(false);
      expect(repository.users.size).toBe(1);
    });

    it('returns the families the user belongs to', async () => {
      const user = await repository.createUser({
        email: 'sophie@example.com',
        displayName: 'Sophie',
        needsProfileSetup: false,
      });
      repository.addFamily(user.id, {
        id: 'family-1',
        name: 'Famille Dupont',
        role: 'admin' as FamilyRole,
        joinedAt: new Date('2025-01-01T00:00:00.000Z'),
      });
      await service.requestMagicLink('sophie@example.com');

      const result = await service.verifyMagicLink(extractToken(adapter.messages[0]));

      expect(result.families).toEqual([
        {
          id: 'family-1',
          name: 'Famille Dupont',
          role: 'admin',
          joinedAt: '2025-01-01T00:00:00.000Z',
        },
      ]);
    });
  });

  describe('authenticateSession', () => {
    it('resolves a live session to its user', async () => {
      await service.requestMagicLink('sophie@example.com');
      const verified = await service.verifyMagicLink(extractToken(adapter.messages[0]));

      const session = await service.authenticateSession(verified.sessionToken);

      expect(session?.user.email).toBe('sophie@example.com');
      expect(session?.sessionId).toBeDefined();
    });

    it('rejects an unknown session token', async () => {
      await expect(service.authenticateSession('unknown')).resolves.toBeUndefined();
    });
  });

  describe('getMe and updateProfile', () => {
    it('returns the current user with their families', async () => {
      const user = await repository.createUser({
        email: 'sophie@example.com',
        displayName: 'Sophie',
        needsProfileSetup: true,
      });
      repository.addFamily(user.id, {
        id: 'family-1',
        name: 'Famille Dupont',
        role: 'member',
        joinedAt: new Date('2025-01-01T00:00:00.000Z'),
      });

      const me = await service.getMe(user.id);

      expect(me.user.id).toBe(user.id);
      expect(me.families).toHaveLength(1);
    });

    it('updates the display name and clears needsProfileSetup', async () => {
      const user = await repository.createUser({
        email: 'sophie@example.com',
        displayName: 'sophie',
        needsProfileSetup: true,
      });

      const updated = await service.updateProfile(user.id, 'Sophie');

      expect(updated.user.displayName).toBe('Sophie');
      expect(updated.user.needsProfileSetup).toBe(false);
      expect(repository.users.get(user.id)?.needsProfileSetup).toBe(false);
    });
  });

  describe('logout', () => {
    it('deletes the current session', async () => {
      await service.requestMagicLink('sophie@example.com');
      const verified = await service.verifyMagicLink(extractToken(adapter.messages[0]));
      const session = await service.authenticateSession(verified.sessionToken);

      await service.logout(session?.sessionId ?? '');

      await expect(service.authenticateSession(verified.sessionToken)).resolves.toBeUndefined();
    });
  });
});

function extractToken(message: MailMessage | undefined): string {
  return new URL(extractUrl(message?.text ?? '')).searchParams.get('token') ?? '';
}

function extractUrl(text: string): string {
  return text.split('\n').find((line) => line.startsWith('http')) ?? '';
}
