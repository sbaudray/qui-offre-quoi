# Spec: Gift Claims — V1

- **Module id**: `gift-claims`
- **Depends on**: `wishlists`
- **Capability map**: [capability-map.md](./capability-map.md)

## Objective

Enable members within a family group to coordinate who gives what (*"Qui offre quoi"*) by claiming and marking wishlist items as purchased, while strictly isolating claims per `family_id` and hiding all claim status and gifter identity from the wishlist owner at both the database-query/API level and the UI level.

### Data Model (Drizzle / PostgreSQL)

1. **`gift_claims`**
   - `id`: `uuid` PK (`defaultRandom()`)
   - `family_id`: `uuid` NOT NULL FK -> `families.id` ON DELETE CASCADE
   - `item_id`: `uuid` NOT NULL UNIQUE
   - `claimer_id`: `uuid` NOT NULL FK -> `users.id` ON DELETE CASCADE
   - `status`: `text` NOT NULL DEFAULT `'claimed'` (`'claimed' | 'purchased'`)
   - `claimed_at`: `timestamptz` NOT NULL DEFAULT `now()`
   - `updated_at`: `timestamptz` NOT NULL DEFAULT `now()`
   - Composite FK `(item_id, family_id) -> wishlist_items(id, family_id)` ON DELETE CASCADE (guarantees at the DB layer that a claim cannot reference an item in another family).
   - Composite FK `(family_id, claimer_id) -> family_memberships(family_id, user_id)` ON DELETE CASCADE (ensures only members of that family can hold claims in it).
   - Index on `(family_id, claimer_id, claimed_at DESC)`.
   - The `UNIQUE` constraint on `item_id` guarantees atomically at the PostgreSQL level that at most one member can claim an item.

### API Contract

All routes under `/api/families/:familyId` require `AuthGuard` + `FamilyMemberGuard`.

| Method & Path | Access | Behavior |
|---|---|---|
| `POST /api/families/:familyId/wishlist-items/:itemId/claim` | Family Member (non-owner) | Claims an unclaimed item in `:familyId` with `status: 'claimed'`. Returns `404` if item missing in `:familyId`, `403` (`SELF_CLAIM_FORBIDDEN`) if `item.ownerId === currentUser.id`, `409` (`ALREADY_CLAIMED`) if already claimed (including Postgres `23505` race handling). Returns `201` `{ claim }`. |
| `PATCH /api/families/:familyId/wishlist-items/:itemId/claim` | Claimer in Family | Body `{ status: 'claimed' | 'purchased' }`. Returns `404` if item or claim missing in `:familyId`, `403` if `claim.claimerId !== currentUser.id` (or if caller is the item owner). Returns `200` `{ claim }`. |
| `DELETE /api/families/:familyId/wishlist-items/:itemId/claim` | Claimer in Family | Releases the claim in `:familyId` (`204`). Returns `404` if item or claim missing in `:familyId`, `403` if `claim.claimerId !== currentUser.id`. |
| `GET /api/families/:familyId/claims/mine` | Family Member | Lists all items claimed by `currentUser.id` within `:familyId`, including item details and recipient `{ id, displayName }`, ordered by recipient `displayName` then `claimedAt DESC`. |
| `GET /api/families/:familyId/wishlists/:userId` *(enrichment)* | Family Member | When `userId !== currentUser.id`, each item includes `claim: GiftClaimSummaryDto \| null`. When `userId === currentUser.id`, `claim` is **never queried or serialized** (`isOwner: true`, `OwnWishlistItemDto[]`). |

### Anti-Spoiler, Tenant Isolation & Edge-Case Rules
1. **Strict server-side anti-spoiler filtering**: `GET /api/families/:familyId/wishlists/me` and `GET /api/families/:familyId/wishlists/:userId` (when `userId === currentUser.id`) return an owner DTO with no `claim` property at all. Claim data is never sent to the recipient's browser.
2. **Strict tenant isolation**: Every claim query and mutation filters by `familyId`, backed by PostgreSQL composite FKs so items, claimers, and claims can never cross family boundaries.
3. **Owner edits/deletions**:
   - If a wishlist owner deletes an item, `ON DELETE CASCADE` removes its `gift_claims` row automatically.
   - If a wishlist owner edits an item, the existing claim stays attached (no notification is sent to the owner).
4. **Concurrent claims**: If two members of the same family click *"Réserver"* simultaneously, PostgreSQL's `UNIQUE(item_id)` causes the second insert to fail with SQLSTATE `23505`, which the service maps cleanly to `409 Conflict` so the UI refreshes and shows who reserved it.

### Frontend Screens & Components (French UI)
- **`/f/:familyId/famille/:userId`** (enhancing `WishlistItemCard` when `isOwner === false`):
  - **Unclaimed**: Badge *"Disponible"* + button *"Réserver ce cadeau"*.
  - **Claimed by current user**: Badge *"Réservé par vous"* or *"Acheté par vous"* + toggle *"Marquer comme acheté"* / *"Remettre en réservé"* + secondary button *"Annuler la réservation"*.
  - **Claimed by another member**: Badge *"Réservé par [Prénom]"* or *"Acheté par [Prénom]"* (muted card styling, no action buttons).
  - On `409 Conflict`, display French toast *"Ce cadeau vient tout juste d'être réservé par un proche."* and invalidate `['families', familyId, 'wishlists', userId]`.
- **`/f/:familyId/mes-reservations`** (*Mes cadeaux réservés*):
  - Summary list for the active family grouped by recipient (*Pour [Prénom]*), showing total reserved/purchased count, item details/link/price, quick *"Acheté"* checkbox/toggle, and *"Annuler"* button.
  - Empty state (*"Vous n'avez encore réservé aucun cadeau dans ce groupe."*) with link to `/f/:familyId/famille`.

## Tech Stack

- **Backend**: NestJS `ClaimsModule`, Drizzle ORM (`gift_claims`), Postgres `23505` error mapping, Zod validation
- **Frontend**: React, TanStack Query (`['families', familyId, 'wishlists', userId]`, `['families', familyId, 'claims', 'mine']`), Tailwind CSS status badges, Shadcn
- **Shared**: `packages/shared/src/schemas/claim.schema.ts` (`claimStatusSchema`, `updateClaimStatusSchema`, `GiftClaimSummaryDto`, `MyClaimItemDto`)

## Commands

```bash
# Generate & run migration for gift_claims
pnpm --filter @qui-offre-quoi/api db:generate
pnpm --filter @qui-offre-quoi/api db:migrate

# Run full workspace tests
pnpm test
pnpm --filter @qui-offre-quoi/api test:int
pnpm build
```

## Project Structure

```text
packages/shared/src/schemas/
└── claim.schema.ts                     # Claim status enums, update schema, DTOs

apps/api/src/
├── claims/
│   ├── claims.controller.ts
│   ├── claims.service.ts
│   └── claims.module.ts
├── db/schema/claims.ts                 # gift_claims table (with family_id composite FKs)
└── test/claims.int-spec.ts

apps/web/src/
├── features/claims/
│   ├── api.ts
│   ├── ClaimControls.tsx
│   └── MyClaimsPage.tsx
```

## Code Style

- Map database constraint errors explicitly into domain HTTP exceptions; never leak raw SQL errors to clients.
- Keep anti-spoiler and `familyId` checks in the service layer (in addition to `FamilyMemberGuard`) so no caller can accidentally expose claim data across users or tenants.

```typescript
// apps/api/src/claims/claims.service.ts
async claimItem(familyId: string, itemId: string, claimerId: string): Promise<GiftClaimSummaryDto> {
  const item = await this.wishlistsService.findItemInFamily(familyId, itemId);
  if (!item) {
    throw new NotFoundException({ code: 'ITEM_NOT_FOUND', message: 'Wishlist item not found' });
  }
  if (item.ownerId === claimerId) {
    throw new ForbiddenException({
      code: 'SELF_CLAIM_FORBIDDEN',
      message: 'Owners cannot claim items on their own wishlist',
    });
  }

  try {
    const [created] = await this.db
      .insert(giftClaims)
      .values({ familyId, itemId, claimerId, status: 'claimed' })
      .returning();
    return this.toClaimSummary(created, claimerId);
  } catch (err) {
    if (isPgUniqueViolation(err)) {
      throw new ConflictException({
        code: 'ALREADY_CLAIMED',
        message: 'This item has already been claimed',
      });
    }
    throw err;
  }
}
```

## Testing Strategy

- **Unit tests**:
  - `isPgUniqueViolation` helper and `claim.schema.spec.ts`.
  - Anti-spoiler DTO mapper unit tests ensuring owner views omit `claim` keys completely.
- **Integration tests (`apps/api/test/claims.int-spec.ts`)** *(critical security, tenant isolation & concurrency suite)*:
  - Member B claims Member A's item in Family 1 -> `201`; Member B toggles `'purchased'` -> `200`; Member B appears in `GET /api/families/:family1Id/claims/mine` and NOT in `GET /api/families/:family2Id/claims/mine`.
  - **Anti-spoiler checks**:
    - Member A calls `GET /api/families/:family1Id/wishlists/me` -> response JSON contains NO `claim`, `claimerId`, or Member B display name.
    - Member A calls `GET /api/families/:family1Id/wishlists/${memberA.id}` -> `isOwner: true` and NO `claim` field on any item.
    - Member A calls `POST /api/families/:family1Id/wishlist-items/:itemId/claim` on their own item -> `403`.
    - Member A calls `PATCH` or `DELETE` on Member B's claim on Member A's item -> `403`.
  - **Cross-tenant isolation checks**:
    - Member of Family 2 (not in Family 1) calling `POST/PATCH/DELETE` claim endpoints on Family 1 -> `403`.
    - User in both Family 1 and Family 2 calling `POST /api/families/:family2Id/wishlist-items/:family1ItemId/claim` -> `404` (`ITEM_NOT_FOUND`).
  - **Concurrency & authorization checks**:
    - Member C attempts to claim an item already claimed by Member B -> `409 Conflict`.
    - Parallel `Promise.all` claim requests from Member B and Member C -> exactly one `201` and one `409`.
    - Member C attempts to `PATCH` or `DELETE` Member B's claim -> `403`.
    - Member A deletes claimed item -> `204` and claim disappears from Member B's `GET /api/families/:family1Id/claims/mine`.
- **Frontend tests**:
  - `ClaimControls` renders *"Disponible"*, *"Réservé par vous"*, and *"Réservé par [Prénom]"* states cleanly; `MyClaimsPage` groups by recipient per active family.

## Boundaries

- **Always**:
  - Require `FamilyMemberGuard` and filter every claim query/mutation by `familyId`.
  - Enforce `item.ownerId !== currentUser.id` before returning or mutating any claim state.
  - Rely on PostgreSQL `UNIQUE(item_id)` to prevent double-claiming races.
- **Ask first**:
  - Adding an optional post-Christmas reveal date where owners can view who gave what.
  - Adding a cross-family consolidated "All my gifts across all families" view.
- **Never**:
  - Return `claim`, `claimerId`, or `status` in any API payload sent to the item's owner.
  - Allow claims or claim visibility to leak across `family_id` tenants.
  - Allow one member to override, steal, or cancel another member's claim.

## Success Criteria

1. A family member can claim an available item on another member's wishlist within the same family, toggle it to *"Acheté"*, and release it back to *"Disponible"*.
2. Concurrent claim attempts on the same item result in exactly one success (`201`) and one `409 Conflict`.
3. Cross-tenant claim requests (referencing a family the user isn't in, or an item from another family) are rejected (`403` / `404`).
4. The wishlist owner never receives claim status or gifter identity from any endpoint and receives `403` on claim mutations for their own items.
5. `/f/:familyId/mes-reservations` displays all gifts claimed by the logged-in user in that family grouped by recipient.
6. All unit and integration tests across the entire monorepo pass (`pnpm test`, `pnpm --filter @qui-offre-quoi/api test:int`, `pnpm build`, `pnpm lint`).

## Out of Scope (Deferred)

- **Cross-family consolidated "All reservations" view**: Deferred to V2 (`V1` scopes `/f/:familyId/mes-reservations` to the active family).
- **Secret off-list gift ideas (surprise gifts added by others)**: Deferred to V2 (`V1` supports claiming items on the recipient's wishlist only).
- **Group / pooled gifts & multi-quantity items**: Deferred to V2 (`V1` enforces single claim per item).
- **Post-Christmas reveal mode**: Deferred to V2 (claims stay permanently hidden from recipients in `V1`).
- **Real-time WebSocket/SSE live claim updates**: Deferred to V2 (`V1` uses standard TanStack Query refetches + `409` conflict recovery).

## Open Questions

None — multi-tenant family isolation, single-claim behavior, and anti-spoiler rules are confirmed.
