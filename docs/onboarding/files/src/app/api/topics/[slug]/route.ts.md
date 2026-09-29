# `src/app/api/topics/[slug]/route.ts`

## What This File Is For
This file is the HTTP API adapter for operations on one topic identified by slug.

It acts as a boundary file:
- `GET` reads a topic page model
- `PATCH` edits limited topic fields
- `DELETE` performs a soft delete

This is an adapter, not the main home of forum rules.

## Why This File Matters
This file is important because it shows the difference between:
- read paths that can sometimes work anonymously
- write paths that require authentication and ownership checks
- thin route logic versus deeper domain logic

It is also a good file for learning how permission checks can drift if some operations go through services and others directly touch the database.

## Key Exports / Main Units
- `GET`
  - Loads a topic page model by slug using `getTopicPage`.
- `PATCH`
  - Allows the author or staff to update the title and/or category.
- `DELETE`
  - Allows the author or staff to soft-delete the topic by setting `deletedAt`.

## How It Works
### GET
The read path is intentionally tolerant:
- It tries `requireApiUser()`, but catches failures and converts them to `null`.
- It passes the optional viewer into `getTopicPage(slug, user)`.
- If the service returns nothing, the route sends `404`.

That pattern teaches an important lesson: authentication and personalization are related, but not identical. A user may be absent, but the read may still be valid.

### PATCH
The update path is stricter:
- Requires an authenticated user.
- Reads the JSON body.
- Loads the existing topic directly from Prisma.
- Allows the update only if the current user is the author or `isStaff(user)`.
- Updates only `title` and `categoryId`.
- Recomputes `slug` when the title changes.

The update shape is intentionally narrow, which is usually good. Narrow update routes are easier to review than generic "edit anything" endpoints.

### DELETE
The delete path follows the same authorization pattern as `PATCH`.

Instead of removing the row, it sets `deletedAt`.
That is a classic moderation-friendly soft-delete pattern because it preserves history and relationships.

## How It Connects To Other Files
Inbound relationships:
- Called by topic-management clients that want JSON rather than server-action form submission.

Outbound relationships:
- `src/lib/forum-core.ts` powers the read model through `getTopicPage`.
- `src/lib/api.ts` provides auth and response helpers.
- `src/lib/db.ts` exposes Prisma for direct topic reads/writes.
- `src/lib/permissions.ts` provides `isStaff`.
- `src/lib/utils.ts` provides `slugify`.

Important contracts:
- Slug uniqueness and topic structure are ultimately enforced at the persistence layer.
- `getTopicPage` is responsible for read-side visibility filtering, not this route.

## Important Design Choices
- Service for reads, direct Prisma for writes.
  - Simple and fast in a small app.
  - Risky if write rules become richer and start duplicating logic from services.
- Ownership-or-staff authorization.
  - Easy to understand.
  - May become too simple if category-level moderators or more granular topic permissions are added later.
- Soft delete instead of hard delete.
  - Better for auditability and moderation.
  - Requires every read path to keep respecting `deletedAt`.

## Things A Junior Dev Should Notice
- `GET` and `PATCH` are not symmetrical. The read path goes through a richer service, while writes talk to Prisma directly.
- Changing a title changes the slug. That can affect URLs, links, caches, and references.
- This route checks author/staff, but it does not appear to check whether the user is allowed to move the topic into the target category. That is a review hotspot.

## Code Review Lens
Strong review questions for this file:
- Are we enforcing the same authorization rules for all topic mutations?
- Does changing `categoryId` need an additional category permission check?
- What happens if `slugify(title)` collides with an existing topic slug?
- Are we preserving invariants that other read paths assume, such as soft-delete semantics?
- Should these writes be moved into a dedicated service before this route grows further?

Subtle bugs a junior reviewer might miss:
- allowing authors to move a topic into a category they cannot access
- breaking links by changing slugs without considering redirects or client expectations
- forgetting that direct Prisma writes bypass validation logic that might exist elsewhere

## Common Change Scenarios
- Add support for topic state updates such as close or pin.
  - Inspect moderation flows, trust/role permissions, and UI surfaces that assume who may perform those actions.
- Add category permission checks on move.
  - Inspect `src/lib/permissions.ts`, category visibility logic, and tests around private categories.
- Return more topic metadata from `GET`.
  - Inspect `getTopicPage` first; the route should usually stay thin.
- Convert writes into service calls.
  - Inspect current callers so behavior stays consistent across API routes and server actions.

## Suggested Exercises
- Trace the `GET` path and identify where deleted or hidden posts are filtered.
- Propose a safe way to handle slug collisions during `PATCH`.
- Write a test idea for "author can edit title but cannot move topic into a restricted category."
- Compare this route with a server action path and note what logic is shared versus duplicated.

## Observed Facts vs Inference
Observed from code:
- Anonymous reads are allowed if `getTopicPage` returns visible data.
- `PATCH` and `DELETE` require the user to be the author or staff.
- The route soft-deletes by setting `deletedAt`.

Inference / likely intent:
- The app currently favors a pragmatic monolith style where some route-level writes are still direct.
- If the product grows, this file is a likely candidate for refactoring toward a stronger topic service boundary.
