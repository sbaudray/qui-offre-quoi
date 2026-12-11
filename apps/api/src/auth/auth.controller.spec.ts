import type { INestApplication } from '@nestjs/common';
import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AuthController } from './auth.controller.js';
import { sessionCookieOptions } from './auth.cookies.js';
import { AuthService, type AuthenticatedSession } from './auth.service.js';
import type { UserRecord } from './auth.repository.js';

const user: UserRecord = {
  id: 'user-1',
  email: 'sophie@example.com',
  displayName: 'Sophie',
  needsProfileSetup: false,
  createdAt: new Date('2025-01-01T00:00:00.000Z'),
  updatedAt: new Date('2025-01-01T00:00:00.000Z'),
};

const dtoUser = {
  id: 'user-1',
  email: 'sophie@example.com',
  displayName: 'Sophie',
  needsProfileSetup: false,
};

function createFakeService() {
  return {
    requestMagicLink: vi.fn(),
    verifyMagicLink: vi.fn(),
    getMe: vi.fn(),
    updateProfile: vi.fn(),
    logout: vi.fn(),
    authenticateSession: vi.fn(),
  };
}

describe('AuthController', () => {
  let app: INestApplication;
  let service: ReturnType<typeof createFakeService>;

  async function createApp(nodeEnv = 'test'): Promise<INestApplication> {
    const moduleRef = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        { provide: AuthService, useValue: service },
        { provide: ConfigService, useValue: new ConfigService({ NODE_ENV: nodeEnv }) },
      ],
    }).compile();

    const nestApp = moduleRef.createNestApplication();
    nestApp.setGlobalPrefix('api');
    nestApp.use(cookieParser());
    await nestApp.init();
    return nestApp;
  }

  beforeEach(async () => {
    service = createFakeService();
    app = await createApp();
  });

  afterEach(async () => {
    await app.close();
  });

  describe('POST /api/auth/magic-link', () => {
    it('returns 200 { sent: true } with a normalized email', async () => {
      service.requestMagicLink.mockResolvedValue({ sent: true });

      const response = await request(app.getHttpServer())
        .post('/api/auth/magic-link')
        .send({ email: '  Sophie@Example.com ' });

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ sent: true });
      expect(service.requestMagicLink).toHaveBeenCalledWith('sophie@example.com');
    });

    it('rejects invalid email addresses with 400', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/auth/magic-link')
        .send({ email: 'not-an-email' });

      expect(response.status).toBe(400);
      expect(service.requestMagicLink).not.toHaveBeenCalled();
    });
  });

  describe('POST /api/auth/magic-link/verify', () => {
    it('sets the qoq_session cookie and omits the raw session token from the body', async () => {
      service.verifyMagicLink.mockResolvedValue({
        user: dtoUser,
        needsProfileSetup: false,
        families: [],
        sessionToken: 'raw-session-token',
      });

      const response = await request(app.getHttpServer())
        .post('/api/auth/magic-link/verify')
        .send({ token: 'magic-token' });

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ user: dtoUser, needsProfileSetup: false, families: [] });
      expect(response.body).not.toHaveProperty('sessionToken');

      const cookie = response.headers['set-cookie']?.[0] ?? '';
      expect(cookie).toContain('qoq_session=raw-session-token');
      expect(cookie).toContain('HttpOnly');
      expect(cookie).toContain('SameSite=Lax');
      expect(cookie).toContain('Path=/');
      expect(cookie).not.toContain('Secure');
    });

    it('marks the cookie Secure in production', async () => {
      await app.close();
      app = await createApp('production');
      service.verifyMagicLink.mockResolvedValue({
        user: dtoUser,
        needsProfileSetup: false,
        families: [],
        sessionToken: 'raw-session-token',
      });

      const response = await request(app.getHttpServer())
        .post('/api/auth/magic-link/verify')
        .send({ token: 'magic-token' });

      expect(response.headers['set-cookie']?.[0]).toContain('Secure');
    });

    it('propagates 401 when the token is invalid', async () => {
      service.verifyMagicLink.mockRejectedValue(new UnauthorizedException('invalid'));

      const response = await request(app.getHttpServer())
        .post('/api/auth/magic-link/verify')
        .send({ token: 'bad' });

      expect(response.status).toBe(401);
    });
  });

  describe('GET /api/auth/me', () => {
    it('returns 401 without a session cookie', async () => {
      const response = await request(app.getHttpServer()).get('/api/auth/me');

      expect(response.status).toBe(401);
      expect(service.getMe).not.toHaveBeenCalled();
    });

    it('returns the current user for a valid session cookie', async () => {
      service.authenticateSession.mockResolvedValue({
        sessionId: 'session-1',
        user,
      } satisfies AuthenticatedSession);
      service.getMe.mockResolvedValue({
        user: dtoUser,
        families: [{ id: 'family-1', name: 'Famille Dupont', role: 'admin', joinedAt: '2025-01-01T00:00:00.000Z' }],
      });

      const response = await request(app.getHttpServer())
        .get('/api/auth/me')
        .set('Cookie', 'qoq_session=raw-session-token');

      expect(response.status).toBe(200);
      expect(service.authenticateSession).toHaveBeenCalledWith('raw-session-token');
      expect(service.getMe).toHaveBeenCalledWith('user-1');
    });
  });

  describe('PATCH /api/auth/me', () => {
    beforeEach(() => {
      service.authenticateSession.mockResolvedValue({ sessionId: 'session-1', user });
    });

    it('updates the display name', async () => {
      service.updateProfile.mockResolvedValue({ user: dtoUser });

      const response = await request(app.getHttpServer())
        .patch('/api/auth/me')
        .set('Cookie', 'qoq_session=raw-session-token')
        .send({ displayName: 'Sophie' });

      expect(response.status).toBe(200);
      expect(service.updateProfile).toHaveBeenCalledWith('user-1', 'Sophie');
    });

    it('rejects a display name shorter than two characters', async () => {
      const response = await request(app.getHttpServer())
        .patch('/api/auth/me')
        .set('Cookie', 'qoq_session=raw-session-token')
        .send({ displayName: 'S' });

      expect(response.status).toBe(400);
      expect(service.updateProfile).not.toHaveBeenCalled();
    });
  });

  describe('POST /api/auth/logout', () => {
    it('deletes the session and clears the cookie', async () => {
      service.authenticateSession.mockResolvedValue({ sessionId: 'session-1', user });
      service.logout.mockResolvedValue(undefined);

      const response = await request(app.getHttpServer())
        .post('/api/auth/logout')
        .set('Cookie', 'qoq_session=raw-session-token');

      expect(response.status).toBe(204);
      expect(service.logout).toHaveBeenCalledWith('session-1');
      expect(response.headers['set-cookie']?.[0]).toContain('qoq_session=');
    });
  });
});

describe('sessionCookieOptions', () => {
  it('always sets HttpOnly, SameSite=Lax, Path=/, and a 30-day max age', () => {
    expect(sessionCookieOptions('development')).toEqual({
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      secure: false,
      maxAge: 30 * 24 * 60 * 60 * 1000,
    });
  });

  it('only enables Secure in production', () => {
    expect(sessionCookieOptions('production').secure).toBe(true);
  });
});
