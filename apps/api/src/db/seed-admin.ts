import 'reflect-metadata';

import { existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

import { eq } from 'drizzle-orm';
import { z } from 'zod';

import {
  displayNameSchema,
  emailSchema,
  type FamilyRole,
} from '@qui-offre-quoi/shared';

import { envSchema } from '../config/env.schema.js';
import { createDatabase, type Database } from './index.js';
import { families, familyMemberships, users } from './schema/auth.js';

export interface SeedUser {
  id: string;
  email: string;
  displayName: string;
  needsProfileSetup: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface SeedAdminInput {
  email: string;
  name: string;
  family: string;
}

export interface SeedAdminRepository {
  findUserByEmail(email: string): Promise<SeedUser | undefined>;
  createUser(input: {
    email: string;
    displayName: string;
    needsProfileSetup: boolean;
  }): Promise<SeedUser>;
  createFamily(input: { name: string; createdByUserId: string }): Promise<{
    id: string;
    name: string;
  }>;
  addMembership(input: {
    familyId: string;
    userId: string;
    role: FamilyRole;
  }): Promise<void>;
}

export interface SeedAdminResult {
  user: SeedUser;
  family: { id: string; name: string };
  createdUser: boolean;
}

const seedAdminArgsSchema = z.object({
  email: emailSchema,
  name: displayNameSchema,
  family: z.string().trim().min(2).max(80),
});

export function parseSeedAdminArgs(argv: string[]): SeedAdminInput {
  const args = argv[0] === '--' ? argv.slice(1) : argv;
  const flags = new Map<string, string>();

  for (let index = 0; index < args.length; index += 2) {
    const flag = args[index];
    const value = args[index + 1];

    if (!flag?.startsWith('--') || value === undefined) {
      throw new Error(usage());
    }

    flags.set(flag.slice(2), value);
  }

  const parsed = seedAdminArgsSchema.safeParse({
    email: flags.get('email'),
    name: flags.get('name'),
    family: flags.get('family'),
  });

  if (!parsed.success) {
    const missing = ['email', 'name', 'family'].filter((key) => !flags.has(key));

    if (missing.length > 0) {
      throw new Error(
        `Missing required argument(s): ${missing.map((key) => `--${key}`).join(', ')}\n${usage()}`,
      );
    }

    throw new Error(
      `Invalid seed arguments: ${parsed.error.issues.map((issue) => issue.message).join(', ')}\n${usage()}`,
    );
  }

  return parsed.data;
}

export async function seedAdmin(
  repository: SeedAdminRepository,
  input: SeedAdminInput,
): Promise<SeedAdminResult> {
  const email = input.email.trim().toLowerCase();
  const existingUser = await repository.findUserByEmail(email);
  const createdUser = !existingUser;

  const user =
    existingUser ??
    (await repository.createUser({
      email,
      displayName: input.name.trim(),
      needsProfileSetup: false,
    }));

  const family = await repository.createFamily({
    name: input.family.trim(),
    createdByUserId: user.id,
  });

  await repository.addMembership({
    familyId: family.id,
    userId: user.id,
    role: 'admin',
  });

  return { user, family, createdUser };
}

class DrizzleSeedAdminRepository implements SeedAdminRepository {
  constructor(private readonly db: Database) {}

  async findUserByEmail(email: string): Promise<SeedUser | undefined> {
    const [user] = await this.db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    return user;
  }

  async createUser(input: {
    email: string;
    displayName: string;
    needsProfileSetup: boolean;
  }): Promise<SeedUser> {
    const [user] = await this.db.insert(users).values(input).returning();

    if (!user) {
      throw new Error('Failed to create seed user');
    }

    return user;
  }

  async createFamily(input: {
    name: string;
    createdByUserId: string;
  }): Promise<{ id: string; name: string }> {
    const [family] = await this.db
      .insert(families)
      .values({ name: input.name, createdByUserId: input.createdByUserId })
      .returning({ id: families.id, name: families.name });

    if (!family) {
      throw new Error('Failed to create seed family');
    }

    return family;
  }

  async addMembership(input: {
    familyId: string;
    userId: string;
    role: FamilyRole;
  }): Promise<void> {
    await this.db.insert(familyMemberships).values(input);
  }
}

function loadEnvironment(): void {
  for (const file of ['.env.local', '.env', '../../.env.local', '../../.env']) {
    if (existsSync(file)) {
      process.loadEnvFile(file);
    }
  }
}

function usage(): string {
  return 'Usage: seed:admin -- --email <email> --name "<display name>" --family "<family name>"';
}

async function main(): Promise<void> {
  loadEnvironment();

  const env = envSchema.parse(process.env);
  const input = parseSeedAdminArgs(process.argv.slice(2));
  const connection = createDatabase(env.DATABASE_URL);

  try {
    const result = await seedAdmin(new DrizzleSeedAdminRepository(connection.db), input);

    console.log(
      [
        result.createdUser ? 'Created user.' : 'Reused existing user.',
        `User: ${result.user.email} (${result.user.displayName})`,
        `Family: ${result.family.name} (${result.family.id})`,
        `Admin membership granted.`,
      ].join('\n'),
    );
  } finally {
    await connection.pool.end();
  }
}

const invokedDirectly =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (invokedDirectly) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
