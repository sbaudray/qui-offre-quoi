import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import type { AuthFamilySummaryDto, AuthUserDto } from '@qui-offre-quoi/shared';

import { MailerService } from '../mailer/mailer.service.js';
import {
  AUTH_REPOSITORY,
  type AuthRepositoryPort,
  type FamilyMembershipSummary,
  type UserRecord,
} from './auth.repository.js';
import {
  MAGIC_LINK_TTL_MS,
  SESSION_TTL_MS,
  deriveDisplayName,
  generateToken,
  hashToken,
} from './auth.tokens.js';

export interface VerifyMagicLinkResult {
  user: AuthUserDto;
  needsProfileSetup: boolean;
  families: AuthFamilySummaryDto[];
  sessionToken: string;
}

export interface AuthMeResult {
  user: AuthUserDto;
  families: AuthFamilySummaryDto[];
}

export interface UpdateProfileResult {
  user: AuthUserDto;
}

export interface AuthenticatedSession {
  sessionId: string;
  user: UserRecord;
}

@Injectable()
export class AuthService {
  constructor(
    @Inject(AUTH_REPOSITORY) private readonly repository: AuthRepositoryPort,
    private readonly mailer: MailerService,
    private readonly config: ConfigService,
  ) {}

  async requestMagicLink(email: string): Promise<{ sent: true }> {
    const normalizedEmail = normalizeEmail(email);
    const user = await this.repository.findUserByEmail(normalizedEmail);
    const allowSelfSignup = this.config.get<boolean>('ALLOW_SELF_SIGNUP') ?? true;

    if (!user && !allowSelfSignup) {
      return { sent: true };
    }

    const { raw, tokenHash } = generateToken();
    await this.repository.insertMagicLinkToken({
      email: normalizedEmail,
      userId: user?.id ?? null,
      tokenHash,
      expiresAt: new Date(Date.now() + MAGIC_LINK_TTL_MS),
    });

    await this.mailer.sendMagicLinkEmail({
      to: normalizedEmail,
      url: `${this.webOrigin()}/auth/verify?token=${raw}`,
    });

    return { sent: true };
  }

  async verifyMagicLink(rawToken: string): Promise<VerifyMagicLinkResult> {
    const now = new Date();
    const consumed = await this.repository.consumeMagicLinkToken(hashToken(rawToken), now);

    if (!consumed) {
      throw new UnauthorizedException({
        code: 'INVALID_MAGIC_LINK',
        message: 'Invalid or expired magic link',
      });
    }

    const email = normalizeEmail(consumed.email);
    let user = await this.repository.findUserByEmail(email);

    if (!user) {
      user = await this.repository.createUser({
        email,
        displayName: deriveDisplayName(email),
        needsProfileSetup: true,
      });
    }

    const session = generateToken();
    await this.repository.createSession({
      userId: user.id,
      tokenHash: session.tokenHash,
      expiresAt: new Date(now.getTime() + SESSION_TTL_MS),
    });

    const families = await this.familiesForUser(user.id);

    return {
      user: toAuthUser(user),
      needsProfileSetup: user.needsProfileSetup,
      families,
      sessionToken: session.raw,
    };
  }

  async authenticateSession(rawSessionToken: string): Promise<AuthenticatedSession | undefined> {
    return this.repository.findSessionUser(hashToken(rawSessionToken), new Date());
  }

  async getMe(userId: string): Promise<AuthMeResult> {
    const user = await this.repository.findUserById(userId);

    if (!user) {
      throw new UnauthorizedException({
        code: 'UNAUTHENTICATED',
        message: 'Authentication required',
      });
    }

    return {
      user: toAuthUser(user),
      families: await this.familiesForUser(user.id),
    };
  }

  async updateProfile(userId: string, displayName: string): Promise<UpdateProfileResult> {
    const user = await this.repository.updateUserDisplayName(userId, displayName);

    if (!user) {
      throw new UnauthorizedException({
        code: 'UNAUTHENTICATED',
        message: 'Authentication required',
      });
    }

    return { user: toAuthUser(user) };
  }

  async logout(sessionId: string): Promise<void> {
    await this.repository.deleteSession(sessionId);
  }

  private async familiesForUser(userId: string): Promise<AuthFamilySummaryDto[]> {
    const memberships = await this.repository.listFamiliesForUser(userId);

    return memberships.map(toFamilySummary);
  }

  private webOrigin(): string {
    return this.config.get<string>('WEB_ORIGIN') ?? 'http://localhost:5173';
  }
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function toAuthUser(user: UserRecord): AuthUserDto {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    needsProfileSetup: user.needsProfileSetup,
  };
}

function toFamilySummary(membership: FamilyMembershipSummary): AuthFamilySummaryDto {
  return {
    id: membership.id,
    name: membership.name,
    role: membership.role,
    joinedAt: membership.joinedAt.toISOString(),
  };
}
