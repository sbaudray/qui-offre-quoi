import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

import swc from 'unplugin-swc';
import { defineConfig } from 'vitest/config';

const envFile = resolve(process.cwd(), '.env.test');
if (existsSync(envFile)) {
  process.loadEnvFile(envFile);
}

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL ??= 'postgresql://qoq:qoq@localhost:5432/qui_offre_quoi';
process.env.WEB_ORIGIN ??= 'http://localhost:5173';

export default defineConfig({
  plugins: [
    swc.vite({
      jsc: {
        target: 'es2022',
        parser: {
          syntax: 'typescript',
          decorators: true,
        },
        transform: {
          legacyDecorator: true,
          decoratorMetadata: true,
        },
      },
    }),
  ],
  test: {
    environment: 'node',
    include: ['test/**/*.int-spec.ts'],
    testTimeout: 15_000,
    hookTimeout: 30_000,
  },
});
