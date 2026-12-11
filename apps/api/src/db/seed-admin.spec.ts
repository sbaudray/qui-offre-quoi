import { describe, expect, it } from 'vitest';

import {
  parseSeedAdminArgs,
  seedAdmin,
  type SeedAdminRepository,
} from './seed-admin.js';

describe('parseSeedAdminArgs', () => {
  it('parses --email, --name, and --family flags', () => {
    const input = parseSeedAdminArgs([
      '--email',
      ' Admin@Famille.local ',
      '--name',
      ' Sophie ',
      '--family',
      ' Famille Dupont ',
    ]);

    expect(input).toEqual({
      email: 'admin@famille.local',
      name: 'Sophie',
      family: 'Famille Dupont',
    });
  });

  it('ignores the leading -- separator forwarded by pnpm', () => {
    const input = parseSeedAdminArgs([
      '--',
      '--email',
      'admin@famille.local',
      '--name',
      'Sophie',
      '--family',
      'Famille Dupont',
    ]);

    expect(input.email).toBe('admin@famille.local');
  });

  it('rejects a missing argument with a clear message', () => {
    expect(() => parseSeedAdminArgs(['--email', 'admin@famille.local'])).toThrow(
      /--name/,
    );
  });

  it('rejects an invalid email address', () => {
    expect(() =>
      parseSeedAdminArgs([
        '--email',
        'not-an-email',
        '--name',
        'Sophie',
        '--family',
        'Famille Dupont',
      ]),
    ).toThrow(/email/i);
  });
});

describe('seedAdmin', () => {
  it('creates the initial user, family, and admin membership', async () => {
    const repository = createFakeSeedRepository();

    const result = await seedAdmin(repository, {
      email: 'admin@famille.local',
      name: 'Sophie',
      family: 'Famille Dupont',
    });

    expect(result.createdUser).toBe(true);
    expect(result.user).toMatchObject({
      id: 'user-1',
      email: 'admin@famille.local',
      displayName: 'Sophie',
      needsProfileSetup: false,
    });
    expect(result.family).toMatchObject({
      id: 'family-1',
      name: 'Famille Dupont',
    });
    expect(repository.memberships).toEqual([
      { familyId: 'family-1', userId: 'user-1', role: 'admin' },
    ]);
  });

  it('reuses an existing user without creating a duplicate', async () => {
    const repository = createFakeSeedRepository();
    repository.users.push({
      id: 'user-existing',
      email: 'admin@famille.local',
      displayName: 'Sophie',
      needsProfileSetup: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const result = await seedAdmin(repository, {
      email: 'admin@famille.local',
      name: 'Sophie',
      family: 'Famille Dupont',
    });

    expect(result.createdUser).toBe(false);
    expect(result.user.id).toBe('user-existing');
    expect(repository.users).toHaveLength(1);
  });
});

interface FakeSeedRepository extends SeedAdminRepository {
  users: {
    id: string;
    email: string;
    displayName: string;
    needsProfileSetup: boolean;
    createdAt: Date;
    updatedAt: Date;
  }[];
  memberships: { familyId: string; userId: string; role: string }[];
}

function createFakeSeedRepository(): FakeSeedRepository {
  const repository: FakeSeedRepository = {
    users: [],
    memberships: [],
    async findUserByEmail(email) {
      return repository.users.find((user) => user.email === email);
    },
    async createUser(input) {
      const user = {
        id: `user-${repository.users.length + 1}`,
        email: input.email,
        displayName: input.displayName,
        needsProfileSetup: input.needsProfileSetup,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      repository.users.push(user);
      return user;
    },
    async createFamily(input) {
      return { id: `family-${repository.memberships.length + 1}`, name: input.name };
    },
    async addMembership(input) {
      repository.memberships.push(input);
    },
  };

  return repository;
}
