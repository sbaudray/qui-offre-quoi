# Capability Map: Qui Offre Quoi — MVP

Status: approved

| Module id | Responsibility | Depends on | Spec |
|---|---|---|---|
| `workspace-foundation` | `pnpm` + Turborepo monorepo, React & NestJS app shells, PostgreSQL + Drizzle ORM setup, shared Zod/TS package, Docker Compose (Postgres), lint/test/build tooling | — | [SPEC-workspace-foundation.md](./SPEC-workspace-foundation.md) |
| `family-identity` | Multi-tenant private family groups (`families`, `family_memberships`), per-family admin/member roles, email invitations, passwordless magic link authentication, adapter-based mailer (console/Resend), HTTP-only cookie sessions, family switcher | `workspace-foundation` | [SPEC-family-identity.md](./SPEC-family-identity.md) |
| `wishlists` | Per-family wishlist item CRUD (`family_id`-scoped title, description, URL, price, priority), browsing members' wishlists within the active family | `family-identity` | [SPEC-wishlists.md](./SPEC-wishlists.md) |
| `gift-claims` | Per-family single-claim gift reservation (`family_id`-scoped), purchased status toggle, "My Claims" shopping summary, strict server-side anti-spoiler & tenant isolation enforcement | `wishlists` | [SPEC-gift-claims.md](./SPEC-gift-claims.md) |

## Build Order

```text
workspace-foundation ──▶ family-identity ──▶ wishlists ──▶ gift-claims
```

1. `workspace-foundation`
2. `family-identity`
3. `wishlists`
4. `gift-claims`

## Cross-Module Conventions

- **Code & API language**: English for all identifiers, database columns, routes, tests, and documentation.
- **UI language**: French (`"Qui Offre Quoi ?"`) across all user-facing strings in `apps/web`.
- **Boundary contracts**: Defined in each provider module's spec and implemented as shared Zod schemas/types in `packages/shared`.
