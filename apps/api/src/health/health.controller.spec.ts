import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { DatabaseService } from '../db/database.service.js';
import { HealthController } from './health.controller.js';

describe('GET /api/health', () => {
  let app: INestApplication;
  const isHealthyFn = vi.fn();

  beforeEach(async () => {
    isHealthyFn.mockReset();

    const moduleRef = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [{ provide: DatabaseService, useValue: { isHealthy: isHealthyFn } }],
    }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('returns 200 with { status: "ok", db: "up" } when PostgreSQL responds', async () => {
    isHealthyFn.mockResolvedValue(true);

    const response = await request(app.getHttpServer()).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok', db: 'up' });
  });

  it('returns 503 with { status: "error", db: "down" } when the PostgreSQL check fails', async () => {
    isHealthyFn.mockResolvedValue(false);

    const response = await request(app.getHttpServer()).get('/api/health');

    expect(response.status).toBe(503);
    expect(response.body).toEqual({ status: 'error', db: 'down' });
  });
});
