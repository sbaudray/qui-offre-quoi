# Spec: Family Identity — V1

- **Module id**: `family-identity`
- **Depends on**: `workspace-foundation`
- **Capability map**: [capability-map.md](./capability-map.md)

## Objective

Provide multi-tenant, invite-only access to independent family groups (e.g., maternal side, paternal side, friends) using passwordless magic links and HTTP-only cookie sessions, with one account per user and isolated per-family memberships, roles, and invitations.

### Data Model (Drizzle / PostgreSQL)

1. **`users`**
   - `id`: `uuid` PK (`defaultRandom()`)
   - `email`: `text` NOT NULL UNIQUE (always normalized via `.trim().toLowerCase()`)
   - `display_name`: `text` NOT NULL (2–50 chars; initialized from email local-part on first magic-link signup)
   - `needs_profile_setup`: `boolean` NOT NULL DEFAULT `false` (`true` when auto-created via magic link until updated via `PATCH /api/auth/me`)
   - `created_at`, `updated_at`: `timestamptz` NOT NULL DEFAULT `now()`
   - *(Note: `avatar_color` is not persisted in PostgreSQL; it is deterministically computed from the normalized `display_name` hash via `getAvatarColor(displayName)` in `packages/shared`.)*
2. **`families`**
   - `id`: `uuid` PK (`defaultRandom()`)
   - `name`: `text` NOT NULL (2–80 chars, trimmed, e.g. `"Famille Dupont"`)
   - `created_by_user_id`: `uuid` NOT NULL FK -> `users.id` ON DELETE RESTRICT
   - `created_at`, `updated_at`: `timestamptz` NOT NULL DEFAULT `now()`
3. **`family_memberships`**
   - `id`: `uuid` PK (`defaultRandom()`)
   - `family_id`: `uuid` NOT NULL FK -> `families.id` ON DELETE CASCADE
   - `user_id`: `uuid` NOT NULL FK -> `users.id` ON DELETE CASCADE
   - `role`: `text` NOT NULL DEFAULT `'member'` (`'admin' | 'member'`)
   - `joined_at`: `timestamptz` NOT NULL DEFAULT `now()`
   - `UNIQUE(family_id, user_id)` and index on `(user_id, family_id)`.
4. **`invitations`**
   - `id`: `uuid` PK (`defaultRandom()`)
   - `family_id`: `uuid` NOT NULL FK -> `families.id` ON DELETE CASCADE
   - `email`: `text` NOT NULL (normalized lowercase)
   - `token_hash`: `text` NOT NULL UNIQUE (SHA-256 hex of 32-byte random token)
   - `invited_by_user_id`: `uuid` NOT NULL FK -> `users.id` ON DELETE CASCADE
   - `expires_at`: `timestamptz` NOT NULL (7 days from creation)
   - `accepted_at`: `timestamptz` NULL
   - `created_at`: `timestamptz` NOT NULL DEFAULT `now()`
   - Index on `(family_id, email)`.
5. **`magic_link_tokens`**
   - `id`: `uuid` PK
   - `user_id`: `uuid` NULL FK -> `users.id` ON DELETE CASCADE (nullable only if pre-signup flow creates token before user row, or create `magic_link_tokens` with `email` + optional `user_id` — simplest: store `email` NOT NULL + `user_id` NULLABLE, and create/fetch `users` on verify!)
   - `email`: `text` NOT NULL (normalized lowercase)
   - `token_hash`: `text` NOT NULL UNIQUE (SHA-256 hex of 32-byte random token)
   - `expires_at`: `timestamptz` NOT NULL (15 minutes from creation)
   - `used_at`: `timestamptz` NULL
   - `created_at`: `timestamptz` NOT NULL DEFAULT `now()`
6. **`sessions`**
   - `id`: `uuid` PK
   - `user_id`: `uuid` NOT NULL FK -> `users.id` ON DELETE CASCADE
   - `token_hash`: `text` NOT NULL UNIQUE (SHA-256 hex of 32-byte random session token)
   - `expires_at`: `timestamptz` NOT NULL (30 days from creation)
   - `created_at`: `timestamptz` NOT NULL DEFAULT `now()`

### API Contract (Provider Boundary)

All routes under `/api`. Unless marked `Public`, routes require `AuthGuard` (`qoq_session` cookie). Routes with `:familyId` additionally require `FamilyMemberGuard` (verifying a row in `family_memberships` for `(familyId, currentUser.id)` and attaching `req.membership`).

| Method & Path | Access | Behavior |
|---|---|---|
| `POST /api/auth/magic-link` | Public | Body `{ email }`. If user exists (or `ALLOW_SELF_SIGNUP=true`, default `true`), creates single-use 15m token and emails `${WEB_ORIGIN}/auth/verify?token=<raw>`. Always returns `200` `{ sent: true }` to avoid email enumeration. |
| `POST /api/auth/magic-link/verify` | Public | Body `{ token }`. Atomically looks up a matching unused (`used_at IS NULL`), unexpired (`expires_at > now()`) token and marks `used_at = now()`; returns `401 Unauthorized` if invalid, expired, or already used. If no `users` row exists for that email, creates one with `displayName` initialized from the email local-part (clamped to 2–50 chars) and `needsProfileSetup = true`. Creates a 30d session, sets the `qoq_session` HTTP-only cookie, and returns `200 OK` `{ user, needsProfileSetup, families }`. |
| `POST /api/auth/invitations/accept` | Public or Authenticated | Body `{ token, displayName? }`. Validates pending unexpired invite. If caller is already authenticated with a *different* email than `invitation.email`, returns `403` (`EMAIL_MISMATCH`). If no `users` row exists for `invitation.email`, requires `displayName` (2–50 chars) and creates `users` row (`needsProfileSetup: false`). Atomically marks `accepted_at = now()`, inserts `family_memberships` (`role: 'member'`, idempotent if already member), issues `qoq_session` cookie, and returns `201` `{ user, family }`. |
| `GET /api/auth/me` | Authenticated | Returns `200` `{ user: { id, email, displayName, needsProfileSetup }, families: [{ id, name, role, joinedAt }] }`. |
| `PATCH /api/auth/me` | Authenticated | Body `{ displayName }`. Updates current user's display name across all their families and sets `needsProfileSetup = false` (`200` `{ user }`). |
| `POST /api/auth/logout` | Authenticated | Deletes current session row, clears `qoq_session` cookie, returns `204`. |
| `GET /api/families` | Authenticated | Lists all families the current user belongs to (`[{ id, name, role, memberCount, joinedAt }]`). |
| `POST /api/families` | Authenticated | Body `{ name }`. Creates a new `families` row and inserts `family_memberships` (`role: 'admin'`) for `currentUser.id`. Returns `201` `{ family }`. |
| `PATCH /api/families/:familyId` | Family Admin | Body `{ name }`. Updates the family's name (`200` `{ family }`). |
| `GET /api/families/:familyId/members` | Family Member | Lists members of `:familyId` ordered by `displayName` ascending: `[{ id, displayName, role, joinedAt }]` (never exposes other members' email addresses). |
| `GET /api/families/:familyId/invitations` | Family Admin | Lists invitations for `:familyId` (`id`, `email`, `expiresAt`, `acceptedAt`, `createdAt`). |
| `POST /api/families/:familyId/invitations` | Family Admin | Body `{ email }`. Rejects `409` if that email is already a member of `:familyId`. Creates/replaces pending invitation for `(familyId, email)` (7d TTL) and sends French invite email mentioning the family name with `${WEB_ORIGIN}/invitation?token=<raw>`. Returns `201`. |
| `DELETE /api/families/:familyId/invitations/:invitationId` | Family Admin | Revokes a pending invitation belonging to `:familyId` (`204`; `404` if not in `:familyId`). |

### Tenant Isolation, Guards & Email Delivery
- **Tenant Boundary Guards**:
  - `AuthGuard`: validates `qoq_session` cookie and attaches `req.user`.
  - `FamilyMemberGuard`: reads `:familyId` param, validates UUID format, queries `family_memberships` for `(familyId, req.user.id)`, throws `403` (`NOT_FAMILY_MEMBER`) if absent, and attaches `req.familyMembership`.
  - `FamilyAdminGuard`: requires `req.familyMembership.role === 'admin'`, otherwise throws `403` (`FAMILY_ADMIN_REQUIRED`).
- **Bootstrap / Self-Hosting**:
  - When `ALLOW_SELF_SIGNUP=true` (default), any user can sign in via magic link and create their own family group, while joining existing families requires an invitation.
  - Optional CLI `pnpm --filter @qui-offre-quoi/api seed:admin` remains available to pre-seed an initial user and family for private deployments (`ALLOW_SELF_SIGNUP=false`).
- **Email Service (`MailerModule` — Adapter Pattern)**:
  - Driven by env config:
    - `MAIL_PROVIDER`: `'console' | 'resend'` (default `'console'`)
    - `RESEND_API_KEY`: required non-empty string when `MAIL_PROVIDER=resend` (enforced by Zod env validation at startup)
    - `MAIL_FROM`: sender address (e.g., `'Wishlist <onboarding@resend.dev>'`)
    - `MAIL_SUBJECT_PREFIX`: optional subject prefix (e.g., `'[DEV] '`, default `''`)
  - Uses a `MAIL_ADAPTER` interface (`sendMail({ from, to, subject, html, text })`) with two implementations:
    - `ConsoleMailerAdapter` (`MAIL_PROVIDER=console` for local dev & CI): logs recipient, prefixed subject, and clickable auth/invite link via NestJS `Logger`.
    - `ResendMailerAdapter` (`MAIL_PROVIDER=resend` for dev & prod): sends via the `resend` SDK without logging raw token URLs.
- **Link Scanner Protection**: Emails point to frontend routes (`/auth/verify?token=...` and `/invitation?token=...`), which submit `POST` requests with the token in JSON — `GET` requests never consume tokens.

### Frontend Screens & Navigation (French UI)
- **Persistent Family Switcher (App Shell Header)**:
  - Dropdown showing active family name (e.g. *"Famille Dupont"*) and switching between all families in `user.families`, updating the URL to `/f/:familyId/...` and storing `qoq_last_family_id` in `localStorage`.
  - Includes a **"+ Créer une famille"** button opening the family creation modal/page (`/familles/nouvelle`).
- **`/connexion`**: Email input + *"Envoyer mon lien de connexion"* button + confirmation state (*"Vérifiez votre boîte mail..."*).
- **`/auth/verify`**: Reads `?token=...` and submits `POST /api/auth/magic-link/verify` with `{ token }`. When `needsProfileSetup` is `true` (also persisted on `GET /api/auth/me` if refreshed), prompts for *Prénom / Pseudo* and saves via `PATCH /api/auth/me` (clearing `needsProfileSetup`). Once setup is complete (or `needsProfileSetup` is `false`), redirects to last active family `/f/:familyId/ma-liste` or `/familles/nouvelle` if user has 0 families.
- **`/invitation`**: Reads `?token=...`. For new accounts prompts for *Prénom / Pseudo* (`displayName`); for existing users shows one-click *"Rejoindre la famille"* button. Submits `POST /api/auth/invitations/accept` and redirects to `/f/:familyId/ma-liste`.
- **`/familles/nouvelle`**: Form (*"Créer un groupe familial"*) with family name input, redirecting to the newly created family space.
- **`/f/:familyId/invitations` (Family Admin only)**: Invite form (*"Inviter un proche"*) + pending/accepted invitation list for the active family with revoke action.

## Tech Stack

- **Backend**: NestJS guards (`AuthGuard`, `FamilyMemberGuard`, `FamilyAdminGuard`), `@CurrentUser()` and `@CurrentMembership()` decorators, Node `crypto` (`randomBytes(32)`, `createHash('sha256')`), `resend` SDK (`ResendMailerAdapter` + `ConsoleMailerAdapter`), Drizzle ORM
- **Frontend**: React Router (`/f/:familyId/...`), TanStack Query (`['auth', 'me']`, `['families']`, `['families', familyId, 'members']`, `['families', familyId, 'invitations']`), Tailwind CSS
- **Shared**: `packages/shared` schemas & helpers (`magicLinkRequestSchema`, `verifyMagicLinkSchema`, `acceptInvitationSchema`, `createFamilySchema`, `createInvitationSchema`, `getAvatarColor(displayName)`, `FamilySummaryDto`, `FamilyMemberDto`, `AuthMeDto`)

## Commands

```bash
# Generate & run migrations after adding auth & family tables
pnpm --filter @qui-offre-quoi/api db:generate
pnpm --filter @qui-offre-quoi/api db:migrate

# Optional: seed an initial user + family 
pnpm --filter @qui-offre-quoi/api seed:admin -- --email admin@famille.local --name "Sophie" --family "Famille Dupont"

# Run tests
pnpm --filter @qui-offre-quoi/shared test
pnpm --filter @qui-offre-quoi/api test
pnpm --filter @qui-offre-quoi/api test:int
pnpm --filter @qui-offre-quoi/web test
```

## Project Structure

```text
packages/shared/src/schemas/
└── auth.schema.ts                      # Auth, family, membership, invitation schemas/types

apps/api/src/
├── auth/
│   ├── auth.controller.ts
│   ├── auth.service.ts
│   ├── auth.guard.ts
│   ├── current-user.decorator.ts
│   └── auth.module.ts
├── families/
│   ├── families.controller.ts
│   ├── families.service.ts
│   ├── family-member.guard.ts
│   ├── family-admin.guard.ts
│   ├── current-membership.decorator.ts
│   └── families.module.ts
├── mailer/
│   ├── mail-adapter.interface.ts
│   ├── console-mailer.adapter.ts
│   ├── resend-mailer.adapter.ts
│   ├── mailer.service.ts
│   └── mailer.module.ts
├── db/
│   ├── schema/auth.ts                  # users, families, family_memberships, invitations, magic_link_tokens, sessions
│   ├── seed-admin.ts
└── test/auth.int-spec.ts

apps/web/src/
├── features/auth/
│   ├── api.ts
│   ├── AuthContext.tsx
│   ├── LoginPage.tsx
│   ├── VerifyMagicLinkPage.tsx
│   └── AcceptInvitationPage.tsx
└── features/families/
    ├── FamilySwitcher.tsx
    ├── CreateFamilyPage.tsx
    └── FamilyInvitationsPage.tsx
```

## Code Style

- Store only SHA-256 hashes of tokens in the database; raw tokens exist only in memory when generating the URL/cookie.
- Never trust a client-supplied `familyId` without passing through `FamilyMemberGuard`.

```typescript
// apps/api/src/families/family-member.guard.ts
import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { z } from 'zod';
import { FamiliesService } from './families.service';

const uuidSchema = z.string().uuid();

@Injectable()
export class FamilyMemberGuard implements CanActivate {
  constructor(private readonly familiesService: FamiliesService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();
    const parsedFamilyId = uuidSchema.safeParse(req.params?.familyId);
    if (!parsedFamilyId.success) {
      throw new ForbiddenException({ code: 'NOT_FAMILY_MEMBER', message: 'Access to family denied' });
    }

    const membership = await this.familiesService.findMembership(parsedFamilyId.data, req.user.id);
    if (!membership) {
      throw new ForbiddenException({ code: 'NOT_FAMILY_MEMBER', message: 'Access to family denied' });
    }

    req.familyMembership = membership;
    return true;
  }
}
```

## Testing Strategy

- **Unit tests**:
  - Token hashing & expiration helpers (`auth.service.spec.ts`).
  - `getAvatarColor(displayName)` determinism and palette bounds (`avatar.spec.ts`).
  - Zod schema validation (`auth.schema.spec.ts`: email normalization, `displayName`, `family.name` bounds).
  - `MailerService` + `ConsoleMailerAdapter` / `ResendMailerAdapter` unit tests (`mailer.service.spec.ts`: verifies `MAIL_SUBJECT_PREFIX`, `MAIL_FROM`, adapter selection, and Resend SDK call with mocked client).
  - Env schema unit tests verifying `RESEND_API_KEY` is required when `MAIL_PROVIDER=resend` and optional when `MAIL_PROVIDER=console`.
- **Integration tests (`apps/api/test/auth.int-spec.ts`)**:
  - New user signs in via magic link: `POST /api/auth/magic-link/verify` with `{ token }` creates user from email local-part, sets `qoq_session` cookie, returns `200` `{ user, needsProfileSetup: true, families: [] }`; `PATCH /api/auth/me` updates `displayName` and clears `needsProfileSetup` to `false`; subsequent magic-link verify returns `needsProfileSetup: false`.
  - User creates Family A (`role: 'admin'`), invites Member B -> Member B accepts -> Member B is in Family A (`role: 'member'`).
  - Member B creates Family B (`role: 'admin'` in Family B, still `'member'` in Family A) and invites existing User A -> User A accepts invite while having an existing account -> User A now belongs to both Family A and Family B.
  - **Cross-tenant isolation**: User in Family A calling `GET /api/families/:familyBId/members` or `POST /api/families/:familyBId/invitations` receives `403`.
  - Non-admin member calling `POST /api/families/:familyId/invitations` receives `403`.
  - Token single-use, expiry, and `GET /api/families/:familyId/members` email omission checks.
- **Frontend tests**:
  - Family switcher renders all user families and navigates between `/f/:familyAId/...` and `/f/:familyBId/...`; unauthenticated redirect to `/connexion`.

## Boundaries

- **Always**:
  - Enforce `FamilyMemberGuard` on every `:familyId`-scoped route and `FamilyAdminGuard` on family admin routes.
  - Hash all invitation tokens, magic link tokens, and session tokens with SHA-256 before storing in PostgreSQL.
  - Mark magic link tokens and invitations consumed atomically (`WHERE used_at IS NULL AND expires_at > now()`).
  - Set `HttpOnly`, `SameSite=Lax`, `Path=/` on `qoq_session` (plus `Secure` when `NODE_ENV=production`).
- **Ask first**:
  - Adding OAuth/social login providers or password-based login.
  - Adding member removal / admin role transfer / leaving a family UI in V1.
- **Never**:
  - Log raw magic link tokens, invitation tokens, or session cookie values in `ResendMailerAdapter` or auth controllers (only `ConsoleMailerAdapter` logs verification/invite URLs when `MAIL_PROVIDER=console` for local/CI dev).
  - Trust client-supplied `familyId` without checking `family_memberships`.
  - Consume a magic link or invitation token on an HTTP `GET` request.

## Success Criteria

1. A user can sign in via magic link, create a family group, and invite family members via email.
2. `MailerModule` selects `ConsoleMailerAdapter` when `MAIL_PROVIDER=console` (logging with `MAIL_SUBJECT_PREFIX`) and `ResendMailerAdapter` when `MAIL_PROVIDER=resend` (failing startup validation if `RESEND_API_KEY` is missing).
3. An existing user invited to a second family can accept the invitation without creating a duplicate account and belongs to both isolated families with independent roles (`admin` vs `member`).
4. The UI family switcher lets a multi-family user switch cleanly between their groups, and accessing another family's API route returns `403`.
5. `GET /api/families/:familyId/members` never exposes member email addresses.
6. `POST /api/auth/logout` invalidates the session in PostgreSQL and clears the cookie.
7. All unit and integration tests for `family-identity` pass cleanly.

## Out of Scope (Deferred)

- **Managed profiles for kids or elders without email**: Deferred to V2 (`V1` requires one account per person).
- **Leaving a family / removing a member / transferring admin role UI**: Deferred to V2 (`V1` supports joining and inviting).
- **Account deletion / member deactivation UI**: Deferred to V2.

## Open Questions

None — multi-tenant family groups, per-family roles, magic link auth, and one-account-per-person model are confirmed.
