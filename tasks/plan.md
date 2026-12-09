# Implementation Plan: Qui Offre Quoi — MVP

Source specs:
- `spec/capability-map.md`
- `spec/SPEC-workspace-foundation.md`
- `spec/SPEC-family-identity.md`
- `spec/SPEC-wishlists.md`
- `spec/SPEC-gift-claims.md`

## Overview

Build the **Qui Offre Quoi** MVP as a `pnpm` + Turborepo monorepo (`packages/shared`, `apps/api`, `apps/web`) backed by PostgreSQL 16 and Drizzle ORM. Following the approved capability map build order (`workspace-foundation` → `family-identity` → `wishlists` → `gift-claims`), the work is broken into 19 vertically-sliced tasks across 4 phases with 5 verification checkpoints.

## Architecture Decisions

- **Build order & dependency graph**: `workspace-foundation` → `family-identity` → `wishlists` → `gift-claims`. Each phase builds on the provider boundaries of the previous module.
- **Acyclic `WishlistsModule` ↔ `ClaimsModule` boundary**: `WishlistsService` delegates optional item enrichment on `GET /api/families/:familyId/wishlists/:userId` (only when `viewerId !== ownerId`) to a `WISHLIST_CLAIM_READER` injection token (`WishlistClaimReader` interface), implemented via an acyclic `ClaimsReaderModule` imported by `WishlistsModule`, while `ClaimsModule` imports `WishlistsModule` for `findItemInFamily(familyId, itemId)`.
- **NestJS + Vitest DI compatibility**: Configure `unplugin-swc` in `apps/api/vitest.config.ts` and `apps/api/vitest.int.config.ts` (and explicit `@Inject(...)` where appropriate) so TypeScript decorator metadata works identically in Vitest/Supertest and `nest build`.
- **Compile-time & runtime anti-spoiler isolation**: `packages/shared` splits `OwnWishlistItemDto` (no `claim` key) from `MemberWishlistItemDto` (`claim: GiftClaimSummaryDto | null`) via a discriminated union `FamilyWishlistResponseDto` (`isOwner: true | false`). Server-side owner endpoints never query `gift_claims`.
- **Token & cookie security**: Magic-link (15m), invitation (7d), and session (30d) tokens use `crypto.randomBytes(32)` stored only as SHA-256 hex hashes; `GET` routes never consume tokens; `qoq_session` uses `HttpOnly`, `SameSite=Lax`, `Path=/` (plus `Secure` in production).
- **Pending invitation replacement**: `POST /api/families/:familyId/invitations` runs inside a transaction deleting any prior unaccepted (`accepted_at IS NULL`) invitation for `(familyId, email)` before inserting a new 7-day token.
- **Language split**: English for all code, DB columns (`snake_case`), routes, errors, and tests; French (`"Qui Offre Quoi ?"`) across all user-facing UI strings in `apps/web`.

## Task List

### Phase 1: Workspace Foundation (`workspace-foundation`)
- [ ] Task 1: Initialize monorepo tooling, Docker Compose, and `packages/shared` scaffold
- [ ] Task 2: Scaffold `apps/api` core configuration, Drizzle DB module, and `ZodValidationPipe`
- [ ] Task 3: Implement `GET /api/health` endpoint with unit and PostgreSQL integration tests
- [ ] Task 4: Scaffold `apps/web` with Vite, Tailwind CSS v4, `shadcn/ui`, and French layout shell

### Checkpoint 1: Workspace Foundation (After Tasks 1-4)
- [ ] `docker compose up -d` starts PostgreSQL 16 cleanly
- [ ] `pnpm build`, `pnpm typecheck`, `pnpm lint`, `pnpm test`, and `pnpm --filter @qui-offre-quoi/api test:int` pass
- [ ] `pnpm dev` renders `"Qui Offre Quoi ?"` at `http://localhost:5173` with healthy `/api/health` status and zero console errors

### Phase 2: Family Identity (`family-identity`)
- [ ] Task 5: Define `family-identity` shared schemas, deterministic avatar helper, and Drizzle tables
- [ ] Task 6: Implement adapter-based `MailerModule` (`ConsoleMailerAdapter` & `ResendMailerAdapter`)
- [ ] Task 7: Implement passwordless magic-link auth, session guards, and `seed:admin` CLI
- [ ] Task 8: Implement frontend login, magic-link verification, and profile setup (`/connexion`, `/auth/verify`)

### Checkpoint 2: Authentication & Mailer (After Tasks 5-8)
- [ ] Magic-link login and profile setup work end-to-end with `MAIL_PROVIDER=console`
- [ ] `pnpm build`, `pnpm typecheck`, `pnpm lint`, and `pnpm test` pass across all workspaces

- [ ] Task 9: Implement `FamiliesModule`, tenant isolation guards, and members API
- [ ] Task 10: Implement family invitations API, invite acceptance, and `auth.int-spec.ts`
- [ ] Task 11: Implement frontend family switcher, family creation, and invitations UI

### Checkpoint 3: Family Identity Complete (After Tasks 9-11)
- [ ] Multi-family user creation, invitations, acceptance, and switching verified end-to-end
- [ ] `pnpm build`, `pnpm typecheck`, `pnpm lint`, `pnpm test`, and `pnpm --filter @qui-offre-quoi/api test:int` pass

### Phase 3: Wishlists (`wishlists`)
- [ ] Task 12: Define wishlist shared schemas, Drizzle `wishlist_items` table, and migration
- [ ] Task 13: Implement `WishlistsModule` API endpoints and `wishlists.int-spec.ts`
- [ ] Task 14: Implement "Ma liste" UI (`/f/:familyId/ma-liste`), item drawer, and EUR helpers
- [ ] Task 15: Implement family directory and member wishlist browsing UI (`/f/:familyId/famille`)

### Checkpoint 4: Wishlists Complete (After Tasks 12-15)
- [ ] Isolated per-family wishlist CRUD and member wishlist browsing work end-to-end
- [ ] `pnpm build`, `pnpm typecheck`, `pnpm lint`, `pnpm test`, and `pnpm --filter @qui-offre-quoi/api test:int` pass

### Phase 4: Gift Claims (`gift-claims`)
- [ ] Task 16: Define claim shared schemas, Drizzle `gift_claims` table, and migration
- [ ] Task 17: Implement `ClaimsModule` API, wishlist anti-spoiler enrichment, and `claims.int-spec.ts`
- [ ] Task 18: Implement `ClaimControls` UI on member wishlists (`/f/:familyId/famille/:userId`)
- [ ] Task 19: Implement "Mes cadeaux réservés" summary page (`/f/:familyId/mes-reservations`)

### Checkpoint 5: Full MVP Verification (After Tasks 16-19)
- [ ] All acceptance criteria across all 4 specs met
- [ ] `pnpm build`, `pnpm typecheck`, `pnpm lint`, `pnpm test`, and `pnpm --filter @qui-offre-quoi/api test:int` pass with zero skipped tests
- [ ] Manual end-to-end verification of multi-family isolation, anti-spoiler behavior, and concurrent claims completed

## Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| `pnpm@9.x` not installed on `PATH` | High | Install/enable `pnpm@9.x` before Task 1 and verify `pnpm -v`. |
| Vitest esbuild stripping NestJS DI metadata | High | Configure `unplugin-swc` in `apps/api/vitest*.config.ts` and verify DI in Tasks 2–3. |
| Circular NestJS module dependency (`WishlistsModule` ↔ `ClaimsModule`) | Med | Use `WISHLIST_CLAIM_READER` interface + acyclic `ClaimsReaderModule`. |
| Anti-spoiler regression leaking `claim` to item owner | High | Enforce separate DTOs (`OwnWishlistItemDto`), skip DB join when `viewerId === ownerId`, and assert JSON key absence in `claims.int-spec.ts`. |
| Concurrent claim double-booking race | High | Enforce PostgreSQL `UNIQUE(item_id)` + map SQLSTATE `23505` to `409`, verified via `Promise.all` integration test. |

## Prerequisites / Open Questions

- Ensure `pnpm@9.x` is installed/enabled on `PATH` before executing Task 1 (current machine has `node v26.13.1` and `docker`, but no `pnpm` binary on `PATH`).
