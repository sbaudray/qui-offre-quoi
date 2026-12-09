# Spec: Wishlists — V1

- **Module id**: `wishlists`
- **Depends on**: `family-identity`
- **Capability map**: [capability-map.md](./capability-map.md)

## Objective

Allow every member of a family group to build and maintain an isolated Christmas wishlist for that specific family (title, notes, external product link, indicative price, and priority) and browse the wishlists of other members within the same family.

### Data Model (Drizzle / PostgreSQL)

1. **`wishlist_items`**
   - `id`: `uuid` PK (`defaultRandom()`)
   - `family_id`: `uuid` NOT NULL FK -> `families.id` ON DELETE CASCADE
   - `owner_id`: `uuid` NOT NULL FK -> `users.id` ON DELETE CASCADE
   - `title`: `text` NOT NULL (1–160 chars, trimmed)
   - `description`: `text` NULL (0–1000 chars, optional notes such as size, color, edition)
   - `url`: `text` NULL (max 2048 chars, must parse as valid `http:` or `https:` URL)
   - `price_cents`: `integer` NULL (`>= 0`, optional indicative price in EUR cents)
   - `priority`: `text` NOT NULL DEFAULT `'medium'` (`'low' | 'medium' | 'high'`)
   - `created_at`: `timestamptz` NOT NULL DEFAULT `now()`
   - `updated_at`: `timestamptz` NOT NULL DEFAULT `now()`
   - `UNIQUE(id, family_id)` (supports tenant-safe composite foreign key from `gift_claims`).
   - Composite FK `(family_id, owner_id) -> family_memberships(family_id, user_id)` (ensures items belong to a member of that family).
   - Index on `(family_id, owner_id, created_at DESC)`.

### API Contract (Provider Boundary)

All routes under `/api/families/:familyId` require `AuthGuard` + `FamilyMemberGuard`.

| Method & Path | Access | Behavior |
|---|---|---|
| `GET /api/families/:familyId/wishlists/me` | Family Member | Returns the caller's own wishlist items in `:familyId`, ordered by `priority` (`high`, `medium`, `low`) then `createdAt DESC`. Uses `OwnWishlistItemDto` (never carries claim fields). |
| `GET /api/families/:familyId/wishlists/:userId` | Family Member | Returns `{ owner: FamilyMemberDto, isOwner: boolean, items: WishlistItemDto[] }` for `:userId` inside `:familyId` (`404` if `:userId` is not a member of `:familyId`). When `userId === currentUser.id`, `isOwner` is `true` and claim metadata is never attached. |
| `POST /api/families/:familyId/wishlist-items` | Family Member | Body `{ title, description?, url?, priceCents?, priority? }`. Creates item scoped to `(familyId, currentUser.id)`. Returns `201` `{ item }`. |
| `PATCH /api/families/:familyId/wishlist-items/:itemId` | Item Owner in Family | Partial update of item fields. Returns `404` if item not found in `:familyId`, `403` if `item.ownerId !== currentUser.id`. Updates `updatedAt` and returns `200` `{ item }`. |
| `DELETE /api/families/:familyId/wishlist-items/:itemId` | Item Owner in Family | Deletes item in `:familyId`. Returns `404` if not found in `:familyId`, `403` if `item.ownerId !== currentUser.id`, `204` on success. |

### Provider Extension Point for `gift-claims`
- `WishlistsService` exposes `findItemInFamily(familyId, itemId)` for `gift-claims` to verify item existence within the tenant and check `ownerId`.
- `GET /api/families/:familyId/wishlists/:userId` delegates optional item enrichment to a claim-reader boundary only when `viewerId !== ownerId` (implemented/wired by `gift-claims`).

### Frontend Screens (French UI)
- **`/f/:familyId/ma-liste`** (*Ma liste*):
  - Header with *"Ma liste — [Nom de la famille]"* and primary CTA *"Ajouter une idée"*.
  - Add/Edit drawer with fields: *Titre* (required), *Lien boutique* (URL), *Prix indicatif (€)*, *Priorité* (*Coup de cœur* / *Envie* / *Idée bonus*), *Précisions* (size, color, etc.).
  - List of own items in the active family with edit and delete (with French confirmation prompt) actions, clickable external link (`target="_blank" rel="noopener noreferrer"`), and formatted EUR price (`29,90 €`).
  - Empty state encouraging the member to add their first wish for this family.
- **`/f/:familyId/famille`** (*La famille*):
  - Grid/list of other members in the active family linking to `/f/:familyId/famille/:userId`.
- **`/f/:familyId/famille/:userId`** (*Liste de [Prénom]*):
  - Displays the selected member's wishlist items for `:familyId` sorted by priority/recency, with links, prices, notes, and a slot for `gift-claims` reservation controls when `userId !== currentUser.id`.

## Tech Stack

- **Backend**: NestJS `WishlistsModule`, Drizzle ORM (`wishlist_items`), Zod validation (`packages/shared`)
- **Frontend**: React, TanStack Query (`['families', familyId, 'wishlists', 'me']`, `['families', familyId, 'wishlists', userId]`), Tailwind CSS, Shadcn
- **Shared**: `packages/shared/src/schemas/wishlist.schema.ts` (`createWishlistItemSchema`, `updateWishlistItemSchema`, `WishlistPriority`, `OwnWishlistItemDto`, `FamilyWishlistResponseDto`)

## Commands

```bash
# Generate & run migration for wishlist_items
pnpm --filter @qui-offre-quoi/api db:generate
pnpm --filter @qui-offre-quoi/api db:migrate

# Run tests
pnpm --filter @qui-offre-quoi/shared test
pnpm --filter @qui-offre-quoi/api test
pnpm --filter @qui-offre-quoi/api test:int
pnpm --filter @qui-offre-quoi/web test
```

## Project Structure

```text
packages/shared/src/schemas/
└── wishlist.schema.ts                  # Item schemas, URL/price validation, DTOs

apps/api/src/
├── wishlists/
│   ├── wishlists.controller.ts
│   ├── wishlists.service.ts
│   └── wishlists.module.ts
├── db/schema/wishlists.ts              # wishlist_items table (with family_id)
└── test/wishlists.int-spec.ts

apps/web/src/
├── features/wishlists/
│   ├── api.ts
│   ├── MyWishlistPage.tsx
│   ├── FamilyDirectoryPage.tsx
│   ├── MemberWishlistPage.tsx
│   ├── WishlistItemFormModal.tsx
│   └── WishlistItemCard.tsx
```

## Code Style

- Always filter wishlist queries and mutations by both `id` AND `familyId` (`and(eq(wishlistItems.id, itemId), eq(wishlistItems.familyId, familyId))`).
- Validate URLs strictly so only `http:` and `https:` protocols are accepted (reject `javascript:`, `data:`, `file:` schemes).
- Store money as integer cents (`priceCents`) in PostgreSQL and convert EUR input strings (`"29.90"` / `"29,90"`) at the UI boundary.

```typescript
// packages/shared/src/schemas/wishlist.schema.ts
import { z } from 'zod';

export const wishlistPrioritySchema = z.enum(['low', 'medium', 'high']);

export const safeHttpUrlSchema = z
  .string()
  .trim()
  .max(2048)
  .refine((val) => {
    try {
      const parsed = new URL(val);
      return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch {
      return false;
    }
  }, 'Must be a valid http or https URL');

export const createWishlistItemSchema = z.object({
  title: z.string().trim().min(1).max(160),
  description: z.string().trim().max(1000).nullable().optional(),
  url: safeHttpUrlSchema.nullable().optional(),
  priceCents: z.number().int().min(0).max(10_000_000).nullable().optional(),
  priority: wishlistPrioritySchema.default('medium'),
});
```

## Testing Strategy

- **Unit tests**:
  - `wishlist.schema.spec.ts`: validates `http/https` URLs, rejects `javascript:alert(1)`, rejects negative `priceCents`, enforces title length bounds.
  - Price formatting helper tests in `apps/web` (`2990` -> `"29,90 €"`).
- **Integration tests (`apps/api/test/wishlists.int-spec.ts`)**:
  - Authenticated family member creates, updates, lists (`GET /api/families/:familyId/wishlists/me`), and deletes their own item.
  - User in both Family A and Family B has completely separate wishlists per family (`GET /api/families/:familyAId/wishlists/me` does not return Family B items).
  - **Cross-tenant isolation**:
    - Member of Family A calling `GET`, `POST`, `PATCH`, or `DELETE` under `/api/families/:familyBId/...` returns `403`.
    - Calling `PATCH /api/families/:familyAId/wishlist-items/:itemFromFamilyB` returns `404`.
  - Attempting to `PATCH` or `DELETE` another member's item in the same family returns `403 Forbidden`.
  - `GET /api/families/:familyId/wishlists/:userId` returns `404` if `:userId` is not a member of `:familyId`.
- **Frontend tests**:
  - Rendering `MyWishlistPage` with empty state and populated items; switching active family updates query cache key and displayed list.

## Boundaries

- **Always**:
  - Require `FamilyMemberGuard` and scope every DB query by `familyId`.
  - Enforce ownership (`item.ownerId === currentUser.id`) in `WishlistsService` for every mutation (`PATCH`, `DELETE`).
  - Render user-provided links with `rel="noopener noreferrer"` and strictly `http:`/`https:` URLs.
- **Ask first**:
  - Adding image file uploads (S3/disk storage) or automatic OpenGraph URL scraping.
  - Adding a "copy/share item across my families" feature in V1.
- **Never**:
  - Store floating-point currency values in PostgreSQL.
  - Leak items from one `familyId` into another `familyId`.
  - Allow one member to create, edit, or delete items on another member's wishlist.

## Success Criteria

1. An authenticated member can add, edit, and delete items on their own wishlist per family with persisted PostgreSQL state.
2. A user belonging to two families sees completely isolated wishlists when switching between Family A and Family B.
3. Invalid URLs (`javascript:...`, malformed strings) and negative prices are rejected with `400 VALIDATION_ERROR`.
4. Cross-family API access (`Family A` member targeting `Family B` endpoints or item IDs) is rejected (`403` / `404`).
5. All unit and integration tests for `wishlists` pass with zero failures.

## Out of Scope (Deferred)

- **Cross-family item sync / "clone item to another family"**: Deferred to V2 (`V1` keeps each family's wishlist independent).
- **Image uploads & OpenGraph link preview scraping**: Deferred to V2 (`V1` stores text title, description, URL, price).
- **Multiple wishlists per user within the same family (e.g., birthdays, multiple years)**: Deferred to V2.
- **Drag-and-drop manual item ordering**: Deferred to V2 (`V1` sorts by priority + creation date).

## Open Questions

None — per-family wishlist isolation, item fields, and ownership rules are clear.
