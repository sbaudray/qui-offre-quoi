# Task List: Qui Offre Quoi — MVP

Target task breakdown derived from `spec/capability-map.md` and `spec/SPEC-*.md`.

---

## Task 1: Initialize monorepo tooling, Docker Compose, and `packages/shared` scaffold

**Description:** Set up root `pnpm` + Turborepo workspace configuration, strict TypeScript base config, ESLint 9 flat config + Prettier, `.env.example`, `.gitignore`, and `docker-compose.yml` for PostgreSQL 16, along with the `packages/shared` package skeleton and a baseline health contract schema + unit test.

**Acceptance criteria:**
- [x] Root `pnpm-workspace.yaml`, `turbo.json` (`build`, `dev`, `lint`, `typecheck`, `test`), `tsconfig.base.json` (`strict: true`, `noUncheckedIndexedAccess: true`), `eslint.config.mjs`, `.prettierrc`, `.gitignore`, `.env.example`, and `docker-compose.yml` (`postgres:16-alpine` on `5432`) exist.
- [x] `packages/shared` has zero Node-only or browser-only runtime dependencies and exports `healthResponseSchema`.
- [x] `health.schema.spec.ts` passes under Vitest.

**Verification:**
- [x] Tests pass: `pnpm --filter @qui-offre-quoi/shared test`
- [x] Build succeeds: `pnpm --filter @qui-offre-quoi/shared build`
- [x] Manual check: `docker compose up -d` starts PostgreSQL 16 cleanly and `docker compose ps` reports healthy status. (Verified with rootless `podman compose`; the Docker socket requires root on this host.)

**Dependencies:** None

**Files likely touched:**
- `package.json`, `pnpm-workspace.yaml`, `turbo.json`, `tsconfig.base.json`, `eslint.config.mjs`, `.prettierrc`, `.gitignore`, `.env.example`, `docker-compose.yml`
- `packages/shared/package.json`, `packages/shared/tsconfig.json`, `packages/shared/vitest.config.ts`
- `packages/shared/src/index.ts`, `packages/shared/src/schemas/health.schema.ts`, `packages/shared/src/schemas/health.schema.spec.ts`

**Estimated scope:** Medium (root scaffold + 1 workspace package)

---

## Task 2: Scaffold `apps/api` core configuration, Drizzle DB module, and `ZodValidationPipe`

**Description:** Create the NestJS 11 application skeleton (`apps/api`) with Zod environment validation on startup (`env.schema.ts`), Drizzle ORM PostgreSQL client (`db/index.ts`, `db/schema/index.ts`, `drizzle.config.ts`), `ZodValidationPipe` returning structured `VALIDATION_ERROR` payloads, Vitest SWC config, and `main.ts` (`PORT`, global `/api` prefix, `cookie-parser`, CORS for `WEB_ORIGIN`).

**Acceptance criteria:**
- [ ] Invalid environment variables fail fast on API bootstrap via `env.schema.ts` (verified by unit test).
- [ ] `ZodValidationPipe` validates payloads and throws `BadRequestException` with `{ code: 'VALIDATION_ERROR', message, issues }` (verified by unit test).
- [ ] Drizzle client connects using `DATABASE_URL` and `drizzle.config.ts` targets `src/db/schema/index.ts` and `./drizzle`.

**Verification:**
- [ ] Tests pass: `pnpm --filter @qui-offre-quoi/api test`
- [ ] Build succeeds: `pnpm --filter @qui-offre-quoi/api build`
- [ ] Manual check: `pnpm --filter @qui-offre-quoi/api typecheck` exits `0`.

**Dependencies:** Task 1

**Files likely touched:**
- `apps/api/package.json`, `apps/api/tsconfig.json`, `apps/api/nest-cli.json`, `apps/api/drizzle.config.ts`, `apps/api/vitest.config.ts`
- `apps/api/src/config/env.schema.ts`, `apps/api/src/config/env.schema.spec.ts`
- `apps/api/src/db/index.ts`, `apps/api/src/db/schema/index.ts`
- `apps/api/src/common/pipes/zod-validation.pipe.ts`, `apps/api/src/common/pipes/zod-validation.pipe.spec.ts`
- `apps/api/src/app.module.ts`, `apps/api/src/main.ts`

**Estimated scope:** Medium (API skeleton)

---

## Task 3: Implement `GET /api/health` endpoint with unit and PostgreSQL integration tests

**Description:** Implement `GET /api/health` verifying PostgreSQL connectivity (`SELECT 1`), returning `200` `{ status: 'ok', db: 'up' }` when reachable and `503` when the DB check fails. Configure `vitest.int.config.ts` and `.env.test` for Supertest integration tests against PostgreSQL.

**Acceptance criteria:**
- [ ] `GET /api/health` returns `200 OK` `{ status: 'ok', db: 'up' }` against live PostgreSQL.
- [ ] Mocked DB failure unit test verifies `503 Service Unavailable` response.
- [ ] `test:int` script runs Vitest + Supertest cleanly against PostgreSQL.

**Verification:**
- [ ] Tests pass: `pnpm --filter @qui-offre-quoi/api test && pnpm --filter @qui-offre-quoi/api test:int`
- [ ] Build succeeds: `pnpm --filter @qui-offre-quoi/api build`
- [ ] Manual check: `curl -i http://localhost:3000/api/health` returns `200` with `{ "status": "ok", "db": "up" }`.

**Dependencies:** Task 2

**Files likely touched:**
- `apps/api/vitest.int.config.ts`, `apps/api/.env.test.example`
- `apps/api/src/health/health.controller.ts`, `apps/api/src/health/health.controller.spec.ts`
- `apps/api/src/app.module.ts`, `apps/api/test/health.int-spec.ts`

**Estimated scope:** Small (4-5 files)

---

## Task 4: Scaffold `apps/web` with Vite, Tailwind CSS v4, `shadcn/ui`, and French layout shell

**Description:** Create the React 19 + Vite 6 frontend (`apps/web`) with Tailwind CSS v4 (`@tailwindcss/vite`), `shadcn/ui` (`components.json` with `new-york` style, `rsc: false`, CSS variables), `@/*` path resolution, `cn()` utility, baseline `Button` primitive, TanStack Query + React Router setup, `/api` Vite proxy, French shell (`"Qui Offre Quoi ?"`), and API health connectivity indicator + smoke render test.

**Acceptance criteria:**
- [ ] `apps/web/components.json`, `src/lib/utils.ts` (`cn`), `src/components/ui/button.tsx`, and `@/` alias work cleanly (ready for `pnpm dlx shadcn@latest add`).
- [ ] `App.tsx` renders French header `"Qui Offre Quoi ?"` and checks `/api/health` via TanStack Query.
- [ ] Smoke render test (`App.spec.tsx`) passes under Vitest.

**Verification:**
- [ ] Tests pass: `pnpm --filter @qui-offre-quoi/web test`
- [ ] Build succeeds: `pnpm --filter @qui-offre-quoi/web build`
- [ ] Manual check: `pnpm dev` and opening `http://localhost:5173` renders `"Qui Offre Quoi ?"` with styled `Button` and zero console errors.

**Dependencies:** Task 1, Task 3

**Files likely touched:**
- `apps/web/package.json`, `apps/web/tsconfig.json`, `apps/web/vite.config.ts`, `apps/web/components.json`, `apps/web/index.html`
- `apps/web/src/index.css`, `apps/web/src/main.tsx`, `apps/web/src/App.tsx`, `apps/web/src/App.spec.tsx`
- `apps/web/src/lib/utils.ts`, `apps/web/src/lib/api.ts`, `apps/web/src/lib/queryClient.ts`, `apps/web/src/components/ui/button.tsx`

**Estimated scope:** Medium (web shell)

---

## Checkpoint: After Tasks 1-4 (Workspace Foundation)
- [ ] All unit and integration tests pass (`pnpm test`, `pnpm --filter @qui-offre-quoi/api test:int`)
- [ ] Workspace builds, typechecks, and lints cleanly (`pnpm build`, `pnpm typecheck`, `pnpm lint`)
- [ ] `pnpm dev` serves API (`:3000`) and Web (`:5173`) with healthy DB check
- [ ] Review with human before proceeding

---

## Task 5: Define `family-identity` shared schemas, deterministic avatar helper, and Drizzle tables

**Description:** Implement `packages/shared/src/schemas/auth.schema.ts` (email normalization, `displayName` 2–50 chars, `family.name` 2–80 chars, DTO types) and `getAvatarColor(displayName)` helper with unit tests, plus the Drizzle PostgreSQL schema (`users`, `families`, `family_memberships`, `invitations`, `magic_link_tokens`, `sessions`) and initial SQL migration.

**Acceptance criteria:**
- [ ] `auth.schema.spec.ts` verifies email trimming/lowercasing and length bounds for `displayName` and `family.name`.
- [ ] `avatar.spec.ts` verifies `getAvatarColor(displayName)` determinism and palette bounds.
- [ ] Drizzle migration generates cleanly and `db:migrate` creates all 6 tables with expected FKs, `UNIQUE` constraints, and indexes.

**Verification:**
- [ ] Tests pass: `pnpm --filter @qui-offre-quoi/shared test`
- [ ] Build succeeds: `pnpm --filter @qui-offre-quoi/shared build && pnpm --filter @qui-offre-quoi/api db:generate && pnpm --filter @qui-offre-quoi/api db:migrate`
- [ ] Manual check: Inspect generated SQL migration in `apps/api/drizzle/` for expected constraints and indexes.

**Dependencies:** Checkpoint 1

**Files likely touched:**
- `packages/shared/src/schemas/auth.schema.ts`, `packages/shared/src/schemas/auth.schema.spec.ts`
- `packages/shared/src/utils/avatar.ts`, `packages/shared/src/utils/avatar.spec.ts`, `packages/shared/src/index.ts`
- `apps/api/src/db/schema/auth.ts`, `apps/api/src/db/schema/index.ts`, `apps/api/drizzle/*`

**Estimated scope:** Medium (5-6 source files + migration)

---

## Task 6: Implement adapter-based `MailerModule` (`ConsoleMailerAdapter` & `ResendMailerAdapter`)

**Description:** Extend `env.schema.ts` with `ALLOW_SELF_SIGNUP`, `MAIL_PROVIDER`, `RESEND_API_KEY` (required when `MAIL_PROVIDER=resend`), `MAIL_FROM`, and `MAIL_SUBJECT_PREFIX`. Build `MailerModule` with `MAIL_ADAPTER` interface, `ConsoleMailerAdapter` (logs link via NestJS `Logger`), `ResendMailerAdapter` (uses `resend` SDK without logging raw URLs), and `MailerService` French email builders.

**Acceptance criteria:**
- [ ] Startup validation fails if `MAIL_PROVIDER=resend` and `RESEND_API_KEY` is missing/empty, and passes when `MAIL_PROVIDER=console`.
- [ ] `MailerService` applies `MAIL_SUBJECT_PREFIX` and `MAIL_FROM` and selects the configured adapter.
- [ ] `ResendMailerAdapter` never logs raw magic-link or invitation token URLs.

**Verification:**
- [ ] Tests pass: `pnpm --filter @qui-offre-quoi/api test` (`env.schema.spec.ts`, `mailer.service.spec.ts`)
- [ ] Build succeeds: `pnpm --filter @qui-offre-quoi/api build`
- [ ] Manual check: Verify `MAIL_PROVIDER=resend` without `RESEND_API_KEY` throws Zod startup error.

**Dependencies:** Task 2

**Files likely touched:**
- `apps/api/src/config/env.schema.ts`, `apps/api/src/config/env.schema.spec.ts`
- `apps/api/src/mailer/mail-adapter.interface.ts`, `apps/api/src/mailer/console-mailer.adapter.ts`, `apps/api/src/mailer/resend-mailer.adapter.ts`
- `apps/api/src/mailer/mailer.service.ts`, `apps/api/src/mailer/mailer.service.spec.ts`, `apps/api/src/mailer/mailer.module.ts`

**Estimated scope:** Medium (5-6 source files)

---

## Task 7: Implement passwordless magic-link auth, session guards, and `seed:admin` CLI

**Description:** Build `AuthModule`, `AuthService`, `AuthController`, `AuthGuard`, and `@CurrentUser()` covering `POST /api/auth/magic-link` (respecting `ALLOW_SELF_SIGNUP`, anti-enumeration `200 { sent: true }`), `POST /api/auth/magic-link/verify` (atomic single-use check, auto-user creation from local-part with `needsProfileSetup: true`, 30d `qoq_session` cookie), `GET /api/auth/me`, `PATCH /api/auth/me`, and `POST /api/auth/logout`. Add `db/seed-admin.ts` CLI for private deployments.

**Acceptance criteria:**
- [ ] Magic-link and session tokens are stored exclusively as SHA-256 hashes; `verify` marks `used_at` atomically (`WHERE used_at IS NULL AND expires_at > now()`).
- [ ] `qoq_session` sets `HttpOnly`, `SameSite=Lax`, `Path=/` (and `Secure` when `NODE_ENV=production`).
- [ ] `auth.service.spec.ts` verifies token hashing, expiration, and local-part clamping; `seed:admin` creates an initial user and family cleanly.

**Verification:**
- [ ] Tests pass: `pnpm --filter @qui-offre-quoi/api test` (`auth.service.spec.ts`)
- [ ] Build succeeds: `pnpm --filter @qui-offre-quoi/api build`
- [ ] Manual check: Run `pnpm --filter @qui-offre-quoi/api seed:admin -- --email admin@famille.local --name "Sophie" --family "Famille Dupont"`.

**Dependencies:** Task 5, Task 6

**Files likely touched:**
- `apps/api/src/auth/auth.module.ts`, `apps/api/src/auth/auth.service.ts`, `apps/api/src/auth/auth.service.spec.ts`
- `apps/api/src/auth/auth.controller.ts`, `apps/api/src/auth/auth.guard.ts`, `apps/api/src/auth/current-user.decorator.ts`
- `apps/api/src/db/seed-admin.ts`, `apps/api/src/app.module.ts`, `apps/api/package.json`

**Estimated scope:** Medium (5-6 source files)

---

## Task 8: Implement frontend login, magic-link verification, and profile setup (`/connexion`, `/auth/verify`)

**Description:** Build frontend auth context (`AuthContext.tsx`), API client functions (`features/auth/api.ts`), `/connexion` (`LoginPage.tsx` with French confirmation state *"Vérifiez votre boîte mail..."*), `/auth/verify` (`VerifyMagicLinkPage.tsx` submitting `POST` token and handling `needsProfileSetup` *Prénom / Pseudo* prompt via `PATCH /api/auth/me`), and protected route redirect to `/connexion` + logout action.

**Acceptance criteria:**
- [ ] `/auth/verify` consumes the token strictly via `POST` (never `GET`) and prompts for *Prénom / Pseudo* whenever `needsProfileSetup` is `true` (including on `GET /api/auth/me` refresh).
- [ ] Unauthenticated navigation to protected routes redirects to `/connexion`.
- [ ] Completed verification redirects to `/f/:lastFamilyId/ma-liste` (or `/familles/nouvelle` if 0 families).

**Verification:**
- [ ] Tests pass: `pnpm --filter @qui-offre-quoi/web test`
- [ ] Build succeeds: `pnpm --filter @qui-offre-quoi/web build && pnpm --filter @qui-offre-quoi/web typecheck`
- [ ] Manual check: Request magic link at `/connexion`, open logged `/auth/verify?token=...` URL, complete *Prénom / Pseudo*, and verify session persists across refresh.

**Dependencies:** Task 4, Task 7

**Files likely touched:**
- `apps/web/src/features/auth/api.ts`, `apps/web/src/features/auth/AuthContext.tsx`
- `apps/web/src/features/auth/LoginPage.tsx`, `apps/web/src/features/auth/VerifyMagicLinkPage.tsx`
- `apps/web/src/features/auth/auth.spec.tsx`, `apps/web/src/App.tsx`

**Estimated scope:** Medium (5 files)

---

## Checkpoint: After Tasks 5-8 (Authentication & Mailer)
- [ ] Magic-link signup, profile setup, and logout work end-to-end with `MAIL_PROVIDER=console`
- [ ] `pnpm build`, `pnpm typecheck`, `pnpm lint`, and `pnpm test` pass across all workspaces
- [ ] Review with human before proceeding

---

## Task 9: Implement `FamiliesModule`, tenant isolation guards, and members API

**Description:** Implement `FamilyMemberGuard` (UUID validation + `family_memberships` check → `403 NOT_FAMILY_MEMBER`), `FamilyAdminGuard` (`role === 'admin'` → `403 FAMILY_ADMIN_REQUIRED`), `@CurrentMembership()`, and `FamiliesService`/`FamiliesController` for `GET /api/families`, `POST /api/families`, `PATCH /api/families/:familyId`, and `GET /api/families/:familyId/members` (ordered by `displayName` ASC, omitting email addresses).

**Acceptance criteria:**
- [ ] Creating a family automatically inserts the creator as `'admin'` in `family_memberships`.
- [ ] Every `:familyId` route enforces `AuthGuard` + `FamilyMemberGuard` (and `FamilyAdminGuard` on `PATCH`).
- [ ] `GET /api/families/:familyId/members` never exposes member emails.

**Verification:**
- [ ] Tests pass: `pnpm --filter @qui-offre-quoi/api test`
- [ ] Build succeeds: `pnpm --filter @qui-offre-quoi/api build`
- [ ] Manual check: Verify `GET /api/families/:familyId/members` returns only `{ id, displayName, role, joinedAt }`.

**Dependencies:** Task 7

**Files likely touched:**
- `apps/api/src/families/families.module.ts`, `apps/api/src/families/families.service.ts`, `apps/api/src/families/families.controller.ts`
- `apps/api/src/families/family-member.guard.ts`, `apps/api/src/families/family-admin.guard.ts`, `apps/api/src/families/current-membership.decorator.ts`
- `apps/api/src/app.module.ts`

**Estimated scope:** Medium (5-6 files)

---

## Task 10: Implement family invitations API, invite acceptance, and `auth.int-spec.ts`

**Description:** Add invitation management routes (`GET/POST/DELETE /api/families/:familyId/invitations`) and `POST /api/auth/invitations/accept` (public or authenticated, `403 EMAIL_MISMATCH` if signed in under another email, atomic `accepted_at = now()`, idempotent membership insert, `qoq_session` cookie). Write the full `apps/api/test/auth.int-spec.ts` suite covering signup, multi-family roles, cross-tenant `403`, non-admin `403`, token expiry/reuse, email omission, and logout.

**Acceptance criteria:**
- [ ] `POST /api/families/:familyId/invitations` returns `409` if email is already a family member, replaces prior unaccepted invites for `(familyId, email)`, and emails French invite link.
- [ ] Existing user accepting an invite to a second family keeps independent per-family roles without creating a duplicate `users` row.
- [ ] `apps/api/test/auth.int-spec.ts` passes all security, tenant isolation, and session checks against PostgreSQL.

**Verification:**
- [ ] Tests pass: `pnpm --filter @qui-offre-quoi/api test:int`
- [ ] Build succeeds: `pnpm --filter @qui-offre-quoi/api build`
- [ ] Manual check: Verify `auth.int-spec.ts` runs all multi-family & cross-tenant assertions with zero skipped tests.

**Dependencies:** Task 9

**Files likely touched:**
- `apps/api/src/families/families.controller.ts`, `apps/api/src/families/families.service.ts`
- `apps/api/src/auth/auth.controller.ts`, `apps/api/src/auth/auth.service.ts`
- `apps/api/test/auth.int-spec.ts`

**Estimated scope:** Medium (5 files)

---

## Task 11: Implement frontend family switcher, family creation, and invitations UI

**Description:** Build `FamilySwitcher.tsx` (persistent app-shell dropdown updating `/f/:familyId/...` and `localStorage` `qoq_last_family_id`, plus `"+ Créer une famille"`), `CreateFamilyPage.tsx` (`/familles/nouvelle`), `FamilyInvitationsPage.tsx` (`/f/:familyId/invitations`, admin-only invite + revoke UI), and `AcceptInvitationPage.tsx` (`/invitation` supporting new-user `displayName` and one-click existing-user join). Add frontend tests for family switching and unauthenticated redirects.

**Acceptance criteria:**
- [ ] `FamilySwitcher` renders all user families and navigates cleanly between `/f/:familyAId/...` and `/f/:familyBId/...`.
- [ ] Admin users can send and revoke invitations at `/f/:familyId/invitations`; non-admins cannot access admin controls.
- [ ] `/invitation` handles both new accounts and already-registered users via `POST`.

**Verification:**
- [ ] Tests pass: `pnpm --filter @qui-offre-quoi/web test`
- [ ] Build succeeds: `pnpm --filter @qui-offre-quoi/web build`
- [ ] Manual check: Create two families, invite a second user via console log link, accept at `/invitation`, and switch between families in the header.

**Dependencies:** Task 8, Task 10

**Files likely touched:**
- `apps/web/src/features/families/api.ts`, `apps/web/src/features/families/FamilySwitcher.tsx`
- `apps/web/src/features/families/CreateFamilyPage.tsx`, `apps/web/src/features/families/FamilyInvitationsPage.tsx`
- `apps/web/src/features/auth/AcceptInvitationPage.tsx`, `apps/web/src/features/families/FamilySwitcher.spec.tsx`, `apps/web/src/App.tsx`

**Estimated scope:** Medium (5-6 files)

---

## Checkpoint: After Tasks 9-11 (Family Identity Complete)
- [ ] All unit and integration tests pass (`pnpm test`, `pnpm --filter @qui-offre-quoi/api test:int`)
- [ ] Application builds, typechecks, and lints cleanly (`pnpm build`, `pnpm typecheck`, `pnpm lint`)
- [ ] Multi-family switching, invitations, and `403` tenant isolation verified end-to-end
- [ ] Review with human before proceeding

---

## Task 12: Define wishlist shared schemas, Drizzle `wishlist_items` table, and migration

**Description:** Create `packages/shared/src/schemas/wishlist.schema.ts` (`wishlistPrioritySchema`, `safeHttpUrlSchema` rejecting `javascript:`/`data:`/`file:`, `createWishlistItemSchema`, `updateWishlistItemSchema`, `OwnWishlistItemDto`, `MemberWishlistItemDto`, `FamilyWishlistResponseDto`) with `wishlist.schema.spec.ts`. Add `apps/api/src/db/schema/wishlists.ts` with `UNIQUE(id, family_id)` and composite FK `(family_id, owner_id) -> family_memberships(family_id, user_id)`, then generate and run the Drizzle migration.

**Acceptance criteria:**
- [ ] `wishlist.schema.spec.ts` validates `http:`/`https:` URLs, rejects `javascript:alert(1)`, rejects negative `priceCents`, and enforces title/description bounds.
- [ ] `wishlist_items` migration applies cleanly with composite FK to `family_memberships` and `(family_id, owner_id, created_at DESC)` index.

**Verification:**
- [ ] Tests pass: `pnpm --filter @qui-offre-quoi/shared test`
- [ ] Build succeeds: `pnpm --filter @qui-offre-quoi/api db:generate && pnpm --filter @qui-offre-quoi/api db:migrate`
- [ ] Manual check: Verify composite FK and `UNIQUE(id, family_id)` in generated SQL migration.

**Dependencies:** Checkpoint 3

**Files likely touched:**
- `packages/shared/src/schemas/wishlist.schema.ts`, `packages/shared/src/schemas/wishlist.schema.spec.ts`, `packages/shared/src/index.ts`
- `apps/api/src/db/schema/wishlists.ts`, `apps/api/src/db/schema/index.ts`, `apps/api/drizzle/*`

**Estimated scope:** Small (4 files + migration)

---

## Task 13: Implement `WishlistsModule` API endpoints and `wishlists.int-spec.ts`

**Description:** Implement `WishlistsService`, `WishlistsController`, and `WishlistsModule` covering `GET /wishlists/me`, `GET /wishlists/:userId` (with optional `WISHLIST_CLAIM_READER` enrichment boundary invoked *only* when `viewerId !== ownerId`), `POST /wishlist-items`, `PATCH /wishlist-items/:itemId`, `DELETE /wishlist-items/:itemId`, and `findItemInFamily(familyId, itemId)` for `gift-claims`. Write `apps/api/test/wishlists.int-spec.ts`.

**Acceptance criteria:**
- [ ] All queries and mutations filter by both `id` and `familyId` and verify `item.ownerId === currentUser.id` on `PATCH`/`DELETE` (`403` otherwise, `404` if missing in `:familyId`).
- [ ] `GET /wishlists/:userId` returns `404` if `:userId` is not a member of `:familyId`, and sets `isOwner: true` with no claim reader call when `userId === currentUser.id`.
- [ ] `wishlists.int-spec.ts` passes all CRUD, family isolation, cross-tenant `403`/`404`, and validation (`400`) tests.

**Verification:**
- [ ] Tests pass: `pnpm --filter @qui-offre-quoi/api test:int`
- [ ] Build succeeds: `pnpm --filter @qui-offre-quoi/api build`
- [ ] Manual check: Verify `wishlists.int-spec.ts` runs all cross-family and ownership checks cleanly.

**Dependencies:** Task 12

**Files likely touched:**
- `apps/api/src/wishlists/wishlists.module.ts`, `apps/api/src/wishlists/wishlists.service.ts`, `apps/api/src/wishlists/wishlists.controller.ts`
- `apps/api/src/wishlists/claim-reader.interface.ts`, `apps/api/src/app.module.ts`, `apps/api/test/wishlists.int-spec.ts`

**Estimated scope:** Medium (5-6 files)

---

## Task 14: Implement "Ma liste" UI (`/f/:familyId/ma-liste`), item drawer, and EUR helpers

**Description:** Create `features/wishlists/api.ts`, EUR price formatting/parsing helpers (`2990` ↔ `"29,90 €"`) with unit tests, `WishlistItemCard.tsx` (clickable `target="_blank" rel="noopener noreferrer"` links, priority badge, edit & delete with French confirmation), `WishlistItemFormModal.tsx` (*Titre*, *Lien boutique*, *Prix indicatif (€)*, *Priorité*: *Coup de cœur* / *Envie* / *Idée bonus*, *Précisions*), and `MyWishlistPage.tsx` with French empty state and component tests.

**Acceptance criteria:**
- [ ] Members can add, edit, and delete items on their own wishlist in the active family; switching families isolates query cache keys (`['families', familyId, 'wishlists', 'me']`).
- [ ] Price helper unit tests and `MyWishlistPage` component tests (empty state, populated list, family switch) pass.

**Verification:**
- [ ] Tests pass: `pnpm --filter @qui-offre-quoi/web test`
- [ ] Build succeeds: `pnpm --filter @qui-offre-quoi/web build`
- [ ] Manual check: Add/edit/delete items on `/f/:familyId/ma-liste` and confirm external links use `rel="noopener noreferrer"`.

**Dependencies:** Task 11, Task 13

**Files likely touched:**
- `apps/web/src/features/wishlists/api.ts`, `apps/web/src/features/wishlists/price.ts`, `apps/web/src/features/wishlists/price.spec.ts`
- `apps/web/src/features/wishlists/WishlistItemCard.tsx`, `apps/web/src/features/wishlists/WishlistItemFormModal.tsx`
- `apps/web/src/features/wishlists/MyWishlistPage.tsx`, `apps/web/src/features/wishlists/MyWishlistPage.spec.tsx`, `apps/web/src/App.tsx`

**Estimated scope:** Medium (5-6 files)

---

## Task 15: Implement family directory and member wishlist browsing UI (`/f/:familyId/famille`)

**Description:** Build `FamilyDirectoryPage.tsx` (`/f/:familyId/famille` listing family members with deterministic avatars linking to `/f/:familyId/famille/:userId`) and `MemberWishlistPage.tsx` (`/f/:familyId/famille/:userId` displaying items sorted by priority/recency and exposing an action slot on `WishlistItemCard` when `isOwner === false` for `gift-claims`). Add navigation links in the app shell and component tests.

**Acceptance criteria:**
- [ ] Family members appear in `/f/:familyId/famille` using `getAvatarColor(displayName)` and link to `/f/:familyId/famille/:userId`.
- [ ] `MemberWishlistPage` renders items cleanly without edit/delete owner buttons when viewing another member's list.

**Verification:**
- [ ] Tests pass: `pnpm --filter @qui-offre-quoi/web test`
- [ ] Build succeeds: `pnpm --filter @qui-offre-quoi/web build && pnpm --filter @qui-offre-quoi/web typecheck`
- [ ] Manual check: Browse `/f/:familyId/famille` and open another member's wishlist.

**Dependencies:** Task 14

**Files likely touched:**
- `apps/web/src/features/wishlists/FamilyDirectoryPage.tsx`, `apps/web/src/features/wishlists/MemberWishlistPage.tsx`
- `apps/web/src/features/wishlists/MemberWishlistPage.spec.tsx`, `apps/web/src/App.tsx`

**Estimated scope:** Small (3-4 files)

---

## Checkpoint: After Tasks 12-15 (Wishlists Complete)
- [ ] All unit and integration tests pass (`pnpm test`, `pnpm --filter @qui-offre-quoi/api test:int`)
- [ ] Application builds, typechecks, and lints cleanly (`pnpm build`, `pnpm typecheck`, `pnpm lint`)
- [ ] Isolated per-family wishlist CRUD and member browsing verified end-to-end
- [ ] Review with human before proceeding

---

## Task 16: Define claim shared schemas, Drizzle `gift_claims` table, and migration

**Description:** Create `packages/shared/src/schemas/claim.schema.ts` (`claimStatusSchema`, `updateClaimStatusSchema`, `GiftClaimSummaryDto`, `MyClaimItemDto`) and update `wishlist.schema.ts` (`MemberWishlistItemDto` / `FamilyWishlistResponseDto`) with `claim.schema.spec.ts`. Add `apps/api/src/db/schema/claims.ts` (`gift_claims` with `UNIQUE(item_id)` and composite FKs `(item_id, family_id) -> wishlist_items(id, family_id) ON DELETE CASCADE` and `(family_id, claimer_id) -> family_memberships(family_id, user_id) ON DELETE CASCADE`), then generate and run the Drizzle migration.

**Acceptance criteria:**
- [ ] `claim.schema.spec.ts` validates `'claimed' | 'purchased'` transitions and DTO types.
- [ ] `gift_claims` migration applies cleanly with both composite FKs, `UNIQUE(item_id)`, and `(family_id, claimer_id, claimed_at DESC)` index.

**Verification:**
- [ ] Tests pass: `pnpm --filter @qui-offre-quoi/shared test`
- [ ] Build succeeds: `pnpm --filter @qui-offre-quoi/api db:generate && pnpm --filter @qui-offre-quoi/api db:migrate`
- [ ] Manual check: Verify `UNIQUE(item_id)` and both composite FKs in generated SQL migration.

**Dependencies:** Checkpoint 4

**Files likely touched:**
- `packages/shared/src/schemas/claim.schema.ts`, `packages/shared/src/schemas/claim.schema.spec.ts`
- `packages/shared/src/schemas/wishlist.schema.ts`, `packages/shared/src/index.ts`
- `apps/api/src/db/schema/claims.ts`, `apps/api/src/db/schema/index.ts`, `apps/api/drizzle/*`

**Estimated scope:** Small (4-5 files + migration)

---

## Task 17: Implement `ClaimsModule` API, wishlist anti-spoiler enrichment, and `claims.int-spec.ts`

**Description:** Implement `ClaimsService` (with `isPgUniqueViolation` mapping `23505` → `409 ALREADY_CLAIMED`, anti-spoiler checks, `claimItem`, `updateClaimStatus`, `releaseClaim`, `listMyClaims`), `ClaimsController` (`POST/PATCH/DELETE /wishlist-items/:itemId/claim`, `GET /claims/mine`), and `ClaimsReaderModule` implementing `WISHLIST_CLAIM_READER` wired into `WishlistsModule`. Add unit tests (`claims.service.spec.ts`) and the security/concurrency integration suite (`apps/api/test/claims.int-spec.ts`).

**Acceptance criteria:**
- [ ] Owner endpoints (`/wishlists/me` and `/wishlists/:ownerId` when caller is owner) never query `gift_claims` and contain zero `claim`/`claimerId` keys in serialized JSON.
- [ ] Owner `POST`/`PATCH`/`DELETE` on claims for their own item returns `403`; another member's `PATCH`/`DELETE` returns `403`.
- [ ] Parallel `Promise.all` claim attempts result in exactly one `201` and one `409 Conflict`; item deletion cascades and removes the claim.

**Verification:**
- [ ] Tests pass: `pnpm --filter @qui-offre-quoi/api test && pnpm --filter @qui-offre-quoi/api test:int`
- [ ] Build succeeds: `pnpm --filter @qui-offre-quoi/api build`
- [ ] Manual check: Inspect `claims.int-spec.ts` output verifying all anti-spoiler, tenant isolation, and concurrency assertions pass.

**Dependencies:** Task 13, Task 16

**Files likely touched:**
- `apps/api/src/claims/claims.module.ts`, `apps/api/src/claims/claims-reader.module.ts`
- `apps/api/src/claims/claims.service.ts`, `apps/api/src/claims/claims.service.spec.ts`, `apps/api/src/claims/claims.controller.ts`
- `apps/api/src/wishlists/wishlists.module.ts`, `apps/api/src/app.module.ts`, `apps/api/test/claims.int-spec.ts`

**Estimated scope:** Medium (6 files + tests)

---

## Task 18: Implement `ClaimControls` UI on member wishlists (`/f/:familyId/famille/:userId`)

**Description:** Create `features/claims/api.ts` and `ClaimControls.tsx` rendering the three French reservation states (*"Disponible"* + *"Réserver ce cadeau"*, *"Réservé par vous"* / *"Acheté par vous"* + toggle + *"Annuler la réservation"*, *"Réservé par [Prénom]"* / *"Acheté par [Prénom]"* muted), handling `409 Conflict` with French toast (*"Ce cadeau vient tout juste d'être réservé par un proche."*) and query invalidation, and wire it into `MemberWishlistPage.tsx` / `WishlistItemCard.tsx` only when `isOwner === false`.

**Acceptance criteria:**
- [ ] `ClaimControls` never renders on `MyWishlistPage` or when `isOwner === true`.
- [ ] All three claim states and `409` conflict recovery behave as specified and pass component tests.

**Verification:**
- [ ] Tests pass: `pnpm --filter @qui-offre-quoi/web test`
- [ ] Build succeeds: `pnpm --filter @qui-offre-quoi/web build`
- [ ] Manual check: Reserve, mark as purchased, and release an item on `/f/:familyId/famille/:userId`, and verify owner view shows zero claim badges.

**Dependencies:** Task 15, Task 17

**Files likely touched:**
- `apps/web/src/features/claims/api.ts`, `apps/web/src/features/claims/ClaimControls.tsx`, `apps/web/src/features/claims/ClaimControls.spec.tsx`
- `apps/web/src/features/wishlists/WishlistItemCard.tsx`, `apps/web/src/features/wishlists/MemberWishlistPage.tsx`

**Estimated scope:** Small (4-5 files)

---

## Task 19: Implement "Mes cadeaux réservés" summary page (`/f/:familyId/mes-reservations`)

**Description:** Build `MyClaimsPage.tsx` (`/f/:familyId/mes-reservations`) displaying the active family's claimed gifts grouped by recipient (*Pour [Prénom]*), total reserved/purchased counts, item details/link/price, quick *"Acheté"* toggle, *"Annuler"* action, and French empty state (*"Vous n'avez encore réservé aucun cadeau dans ce groupe."*) with link to `/f/:familyId/famille`. Add navigation link in app shell and component tests.

**Acceptance criteria:**
- [ ] `/f/:familyId/mes-reservations` groups claims by recipient and scopes strictly to `:familyId` (`['families', familyId, 'claims', 'mine']`).
- [ ] Quick *"Acheté"* toggle and *"Annuler"* update both `claims/mine` and member wishlist caches; component tests pass.

**Verification:**
- [ ] Tests pass: `pnpm --filter @qui-offre-quoi/web test`
- [ ] Build succeeds: `pnpm --filter @qui-offre-quoi/web build`
- [ ] Manual check: Claim items for two recipients in Family A, verify grouping at `/f/:familyAId/mes-reservations`, and switch to Family B to confirm isolation.

**Dependencies:** Task 18

**Files likely touched:**
- `apps/web/src/features/claims/MyClaimsPage.tsx`, `apps/web/src/features/claims/MyClaimsPage.spec.tsx`, `apps/web/src/App.tsx`

**Estimated scope:** Small (3 files)

---

## Checkpoint: After Tasks 16-19 (Full MVP Complete)
- [ ] All unit and integration tests pass (`pnpm test`, `pnpm --filter @qui-offre-quoi/api test:int`)
- [ ] Application builds, typechecks, and lints cleanly (`pnpm build`, `pnpm typecheck`, `pnpm lint`)
- [ ] Full end-to-end flow verified: magic link, multi-family switching, wishlists, anti-spoiler enforcement, and concurrent claim handling
- [ ] Final review with human
