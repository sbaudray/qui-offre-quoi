import { Test } from '@nestjs/testing';
import { describe, expect, it } from 'vitest';

import { DatabaseService } from './db/database.service.js';
import { MailerService } from './mailer/mailer.service.js';

describe('AppModule', () => {
  it('resolves services through NestJS dependency injection', async () => {
    process.env.DATABASE_URL = 'postgresql://qoq:qoq@localhost:5432/qui_offre_quoi';
    const { AppModule } = await import('./app.module.js');

    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();

    try {
      expect(moduleRef.get(DatabaseService)).toBeInstanceOf(DatabaseService);
      expect(moduleRef.get(MailerService)).toBeInstanceOf(MailerService);
    } finally {
      await moduleRef.close();
    }
  });
});
