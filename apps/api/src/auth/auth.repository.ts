import { Injectable } from '@nestjs/common';
import { and, eq, gt, isNull } from 'drizzle-orm';

import type { FamilyRole } from '@qui-offre-quoi/shared';

import { DatabaseService } from '../db/database.service.js';
import {
  families,
  familyMemberships,
  magicLinkTokens,
  sessions,
  users,
} from '../db/schema/auth.js';

export const AUTH_REPOSITORY = Symbol('AUTH_REPOSITORY');

export interface UserRecord {
  id: string;
  email: string;
  displayName: string;
  needsProfileSetup: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface SessionRecord {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  createdAt: Date;
}

export interface FamilyMembershipSummary {
  id: string;
  name: string;
  role: FamilyRole;
  joinedAt: Date;
}

export interface AuthRepositoryPort {
  findUserByEmail(email: string): Promise<UserRecord | undefined>;
  findUserById(userId: string): Promise<UserRecord | undefined>;
  createUser(input: {
    email: string;
    displayName: string;
    needsProfileSetup: boolean;
  }): Promise<UserRecord>;
  updateUserDisplayName(userId: string, displayName: string): Promise<UserRecord | undefined>;
  insertMagicLinkToken(input: {
    email: string;
    userId?: string | null;
    tokenHash: string;
    expiresAt: Date;
  }): Promise<void>;
  consumeMagicLinkToken(
    tokenHash: string,
    now: Date,
  ): Promise<{ email: string } | undefined>;
  createSession(input: {
    userId: string;
    tokenHash: string;
    expiresAt: Date;
  }): Promise<void>;
  findSessionUser(
    tokenHash: string,
    now: Date,
  ): Promise<{ sessionId: string; user: UserRecord } | undefined>;
  deleteSession(sessionId: string): Promise<void>;
  listFamiliesForUser(userId: string): Promise<FamilyMembershipSummary[]>;
}

@Injectable()
export class AuthRepository implements AuthRepositoryPort {
  constructor(private readonly database: DatabaseService) {}

  private get db() {
    return this.database.db;
  }

  async findUserByEmail(email: string): Promise<UserRecord | undefined> {
    const [user] = await this.db.select().from(users).where(eq(users.email, email)).limit(1);

    return user;
  }

  async findUserById(userId: string): Promise<UserRecord | undefined> {
    const [user] = await this.db.select().from(users).where(eq(users.id, userId)).limit(1);

    return user;
  }

  async createUser(input: {
    email: string;
    displayName: string;
    needsProfileSetup: boolean;
  }): Promise<UserRecord> {
    const [user] = await this.db.insert(users).values(input).returning();

    if (!user) {
      throw new Error('Failed to create user');
    }

    return user;
  }

  async updateUserDisplayName(
    userId: string,
    displayName: string,
  ): Promise<UserRecord | undefined> {
    const [user] = await this.db
      .update(users)
      .set({ displayName, needsProfileSetup: false, updatedAt: new Date() })
      .where(eq(users.id, userId))
      .returning();

    return user;
  }

  async insertMagicLinkToken(input: {
    email: string;
    userId?: string | null;
    tokenHash: string;
    expiresAt: Date;
  }): Promise<void> {
    await this.db.insert(magicLinkTokens).values({
      email: input.email,
      userId: input.userId ?? null,
      tokenHash: input.tokenHash,
      expiresAt: input.expiresAt,
    });
  }

  async consumeMagicLinkToken(
    tokenHash: string,
    now: Date,
  ): Promise<{ email: string } | undefined> {
    const [token] = await this.db
      .update(magicLinkTokens)
      .set({ usedAt: now })
      .where(
        and(
          eq(magicLinkTokens.tokenHash, tokenHash),
          isNull(magicLinkTokens.usedAt),
          gt(magicLinkTokens.expiresAt, now),
        ),
      )
      .returning({ email: magicLinkTokens.email });

    return token;
  }

  async createSession(input: {
    userId: string;
    tokenHash: string;
    expiresAt: Date;
  }): Promise<void> {
    await this.db.insert(sessions).values(input);
  }

  async findSessionUser(
    tokenHash: string,
    now: Date,
  ): Promise<{ sessionId: string; user: UserRecord } | undefined> {
    const [row] = await this.db
      .select({ sessionId: sessions.id, user: users })
      .from(sessions)
      .innerJoin(users, eq(users.id, sessions.userId))
      .where(and(eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, now)))
      .limit(1);

    return row;
  }

  async deleteSession(sessionId: string): Promise<void> {
    await this.db.delete(sessions).where(eq(sessions.id, sessionId));
  }

  async listFamiliesForUser(userId: string): Promise<FamilyMembershipSummary[]> {
    const rows = await this.db
      .select({
        id: families.id,
        name: families.name,
        role: familyMemberships.role,
        joinedAt: familyMemberships.joinedAt,
      })
      .from(familyMemberships)
      .innerJoin(families, eq(families.id, familyMemberships.familyId))
      .where(eq(familyMemberships.userId, userId))
      .orderBy(familyMemberships.joinedAt);

    return rows.map((row) => ({ ...row, role: row.role as FamilyRole }));
  }
}
