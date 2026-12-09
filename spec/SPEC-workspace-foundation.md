# Spec: Workspace Foundation — V1

- **Module id**: `workspace-foundation`
- **Depends on**: —
- **Capability map**: [capability-map.md](./capability-map.md)

## Objective

Establish the `pnpm` + Turborepo monorepo, local PostgreSQL Docker environment, NestJS backend skeleton with Drizzle ORM, React + Vite + Tailwind CSS + `shadcn/ui` + TanStack Query frontend skeleton, and a shared `packages/shared` contract package so every feature module builds on consistent tooling, validation, and test runners.

### Scope & Responsibilities
1. **Monorepo orchestration**: `pnpm` workspaces + `turbo.json` pipeline (`build`, `dev`, `lint`, `typecheck`, `test`, `test:e2e`).
2. **Local infrastructure**: `docker-compose.yml` running PostgreSQL 16 (`5432`) for local development and integration testing.
3. **Shared package (`packages/shared`)**: Exports Zod schemas, TypeScript types, and domain constants consumed by both `apps/api` and `apps/web`.
4. **API shell (`apps/api`)**: NestJS application listening on `PORT` (default `3000`), global `/api` prefix, `cookie-parser`, CORS configured for `WEB_ORIGIN`, Zod validation pipe, centralized Drizzle DB module, and `GET /api/health` verifying PostgreSQL connectivity (`SELECT 1`).
5. **Web shell (`apps/web`)**: React + Vite + Tailwind CSS v4 + `shadcn/ui` (`new-york` style, `rsc: false`, CSS variables) + TanStack Query + React Router SPA on `5173`, `@/*` path alias, Vite `/api` proxy to `apps/api`, `cn()` utility (`src/lib/utils.ts`), baseline `Button` primitive (`src/components/ui/button.tsx`), French layout shell (`"Qui Offre Quoi ?"`), and API health connectivity check on bootstrap.

## Tech Stack

- **Runtime & Package Manager**: Node.js `>=22` LTS, `pnpm@9.x`, `turbo@2.x`, TypeScript `5.x` (strict mode)
- **Backend (`apps/api`)**: NestJS `11.x`, `drizzle-orm`, `drizzle-kit`, `pg`, `zod`, `cookie-parser`, `@nestjs/config`
- **Frontend (`apps/web`)**: React `19.x`, Vite `6.x`, Tailwind CSS `4.x` (`@tailwindcss/vite`, CSS-first config), `shadcn/ui` (`style: "new-york"`, Radix UI primitives, `class-variance-authority`, `clsx`, `tailwind-merge`, `tw-animate-css`), `@tanstack/react-query` `5.x`, `react-router-dom` `7.x`, `lucide-react`
- **Shared (`packages/shared`)**: `zod` `3.x`
- **Tooling**: ESLint `9.x` (flat config), Prettier `3.x`, Vitest `3.x` (shared + web + api unit tests), Supertest (api integration tests)
- **Database**: PostgreSQL `16-alpine` via Docker Compose

## Commands

```bash
# Infrastructure
docker compose up -d
docker compose down

# Install & build
pnpm install
pnpm build                              # turbo run build across shared, api, web
pnpm typecheck                          # turbo run typecheck
pnpm lint                               # turbo run lint
pnpm lint:fix                           # eslint --fix across workspace

# Development
pnpm dev                                # turbo run dev (starts api on :3000, web on :5173)

# Database (Drizzle)
pnpm --filter @qui-offre-quoi/api db:generate
pnpm --filter @qui-offre-quoi/api db:migrate
pnpm --filter @qui-offre-quoi/api db:studio

# Testing
pnpm test                               # turbo run test (unit tests)
pnpm --filter @qui-offre-quoi/api test:int  # API integration tests against Postgres

# UI Components (shadcn/ui)
pnpm dlx shadcn@latest add <component> -c apps/web
```

## Project Structure

```text
qui-offre-quoi/
├── apps/
│   ├── api/
│   │   ├── drizzle/                    # Generated SQL migrations
│   │   ├── src/
│   │   │   ├── config/                 # Env validation (Zod)
│   │   │   ├── db/                     # Drizzle client, schema index, health check
│   │   │   ├── common/                 # Pipes, filters, decorators
│   │   │   ├── app.module.ts
│   │   │   └── main.ts
│   │   ├── test/                       # Integration tests (*.int-spec.ts)
│   │   ├── drizzle.config.ts
│   │   └── package.json
│   └── web/
│       ├── src/
│       │   ├── components/
│       │   │   └── ui/                 # shadcn/ui primitives (button.tsx, etc.)
│       │   ├── lib/                    # API client (fetch wrapper), queryClient, utils (cn)
│       │   ├── pages/                  # Route pages
│       │   ├── App.tsx
│       │   ├── index.css               # Tailwind CSS v4 + shadcn/ui CSS theme variables
│       │   └── main.tsx
│       ├── components.json             # shadcn/ui CLI configuration
│       ├── tsconfig.json               # Includes @/* -> ./src/* path alias
│       ├── vite.config.ts              # Vite + @tailwindcss/vite + @/* alias
│       └── package.json
├── packages/
│   └── shared/
│       ├── src/
│       │   ├── schemas/                # Zod schemas & inferred types
│       │   └── index.ts
│       └── package.json
├── spec/                               # Capability map & module specs
├── docker-compose.yml
├── .env.example
├── eslint.config.mjs
├── package.json
├── pnpm-workspace.yaml
├── tsconfig.base.json
└── turbo.json
```

## Code Style

- Strict TypeScript (`strict: true`, `noUncheckedIndexedAccess: true`).
- Shared contracts live in `packages/shared`; `apps/api` validates incoming payloads with a reusable `ZodValidationPipe`.
- Frontend imports within `apps/web` use the `@/` path alias (`@/components/ui/...`, `@/lib/utils`); Tailwind class merging uses `cn()` from `@/lib/utils`.
- All DB schema tables use `snake_case` SQL column names mapped to `camelCase` TypeScript properties in Drizzle.
- UI copy is in French; all code, routes, errors, and logs are in English.

```typescript
// apps/api/src/common/pipes/zod-validation.pipe.ts
import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';
import { ZodSchema } from 'zod';

@Injectable()
export class ZodValidationPipe<T> implements PipeTransform<unknown, T> {
  constructor(private readonly schema: ZodSchema<T>) {}

  transform(value: unknown): T {
    const parsed = this.schema.safeParse(value);
    if (!parsed.success) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Invalid request payload',
        issues: parsed.error.flatten().fieldErrors,
      });
    }
    return parsed.data;
  }
}
```

## Testing Strategy

- **Unit tests (`*.spec.ts` / `*.test.ts`)**: Vitest across `packages/shared`, `apps/api`, and `apps/web`.
- **Integration tests (`apps/api/test/*.int-spec.ts`)**: Vitest + Supertest against a real PostgreSQL test database (`DATABASE_URL` in `.env.test`), running Drizzle migrations before suite execution.
- **Foundation tests**:
  - `packages/shared`: Zod schema unit tests.
  - `apps/api`: `GET /api/health` integration test returning `{ status: 'ok', db: 'up' }` (`200`) and verifying `503` behavior if DB check fails (mocked query failure unit test).
  - `apps/web`: Smoke render test of `<App />` showing French app header `"Qui Offre Quoi ?"`.
- **Target**: All new pipes, helpers, and API endpoints have automated unit or integration tests before moving to the next module.

## Boundaries

- **Always**:
  - Validate all environment variables on API startup via Zod (`apps/api/src/config/env.schema.ts`).
  - Keep `packages/shared` free of Node-only or browser-only runtime dependencies.
  - Add new `shadcn/ui` primitives to `apps/web/src/components/ui/` via the `shadcn` CLI rather than hand-rolling duplicate base primitives.
  - Run `pnpm build`, `pnpm typecheck`, `pnpm lint`, and `pnpm test` before marking work complete.
- **Ask first**:
  - Changing Node/pnpm major versions or adding new workspace packages.
  - Introducing new infrastructure containers beyond PostgreSQL.
  - Modifying Drizzle migration history after migrations have been committed.
- **Never**:
  - Commit `.env` files, real SMTP credentials, or session secrets.
  - Use `synchronize: true` or auto-push schema changes in production; always use versioned Drizzle SQL migrations.
  - Bypass TypeScript checks (`@ts-ignore`, `any`) to silence workspace build errors.

## Success Criteria

1. `docker compose up -d` starts PostgreSQL 16 cleanly, and `pnpm --filter @qui-offre-quoi/api db:migrate` completes with exit code `0`.
2. `pnpm build`, `pnpm typecheck`, and `pnpm lint` pass across all workspaces (`shared`, `api`, `web`) with zero errors.
3. `GET /api/health` returns `200 OK` with `{ "status": "ok", "db": "up" }` when PostgreSQL is reachable.
4. `pnpm dev` starts both `apps/api` and `apps/web`, and loading `http://localhost:5173` renders the French app shell (including a styled `shadcn/ui` `Button` primitive) without console errors.
5. `apps/web/components.json`, `@/` path resolution, `src/lib/utils.ts` (`cn`), and `src/components/ui/button.tsx` are configured so `pnpm dlx shadcn@latest add <component> -c apps/web` works cleanly for downstream modules.
6. `pnpm test` and `pnpm --filter @qui-offre-quoi/api test:int` pass with zero skipped tests.

## Out of Scope (Deferred)

- **Production deployment manifests (Dockerfile / Fly.io / Railway / Nginx)**: Deferred to post-MVP shipping phase.
- **CI/CD GitHub Actions workflow**: Deferred until core MVP modules are implemented (or added separately).
- **Playwright end-to-end browser suite**: Deferred until all 4 modules are integrated (API integration + component tests cover MVP modules).
