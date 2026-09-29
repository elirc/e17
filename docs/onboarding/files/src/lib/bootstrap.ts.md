# `src/lib/bootstrap.ts`

## What This File Is For
This file guarantees that baseline reference data exists in the database.

It is initialization logic. It is not user-facing feature logic, but many user-facing features depend on it.

## Why This File Matters
A junior developer can miss how important "baseline data" is in systems with roles, permissions, and trust levels.

Broader concepts it teaches:
- treating configuration-like concepts as data
- lazy initialization
- the tradeoff between easy local setup and strict deployment-time migrations

## Key Exports / Main Units
- `ensureForumBootstrapped()`
  - Ensures trust levels, roles, permissions, role-permission assignments, and site settings exist.
- `trustLevels`
  - Default trust-level definitions.
- `permissions`
  - Mapping from permission codes to roles.
- `roles`
  - Default role definitions.
- `siteSettings`
  - Default instance settings.

## How It Works
The function uses a module-level `bootstrapped` flag to avoid repeating work in one process.

Then it upserts, in order:
- trust levels
- roles
- permissions
- role-permission links
- site settings

The use of `upsert` is the key pattern here. It makes the routine safe to run repeatedly.

This file also reveals an architectural choice: the app's permission model is backed by data rows, not only enums and if-statements.

## How It Connects To Other Files
Inbound relationships:
- `src/lib/auth.ts` calls it before session/user operations.
- `src/lib/forum-core.ts` and `src/lib/messages.ts` call it before rule-dependent behavior.
- `prisma/seed.ts` relies on it before creating demo users.
- Tests call it as part of database setup.

Outbound relationships:
- Writes to models defined in `prisma/schema.prisma`.
- Shapes permission behavior used later by `src/lib/permissions.ts` and authorization checks in services.

## Important Design Choices
- Runtime bootstrapping instead of only a one-time migration
  - Easier local setup.
  - More surprising than deployment-time-only initialization.
- Reference data stored in the database
  - More flexible and auditable.
  - Requires code and data to stay aligned.
- Module-local `bootstrapped` cache
  - Simple optimization.
  - Not a cross-process guarantee.

## Things A Junior Dev Should Notice
- This function reduces setup pain, but it also means requests can have initialization side effects.
- The permission-to-role mapping here is part of the real security model.
- If you change a role or permission enum, you probably need to change this file too.

## Code Review Lens
Focus on:
- whether every enum addition is reflected here
- whether changes are idempotent
- whether the initialization order matters
- whether a new default unintentionally broadens permissions

Easy-to-miss risks:
- adding a permission enum but forgetting to assign it to any role
- changing trust thresholds without updating tests or expected user flows
- relying too much on the in-memory `bootstrapped` flag for correctness

## Common Change Scenarios
- Add a new permission
  - Also inspect role checks, permission helpers, services, and tests.
- Change trust thresholds
  - Also inspect `deriveTrustLevel()` and any seeded user counters.
- Add a new site setting
  - Also inspect the services that read `siteSettings`.

## Suggested Exercises
- Explain why `upsert` is safer here than separate "find then create" logic.
- Pick one permission and trace where it is enforced later in the codebase.
- Identify which defaults would affect a brand-new local database most strongly.

## Observed Facts vs Inference
Observed from code:
- Roles, permissions, trust levels, and settings are inserted or updated here.
- The function is called in normal runtime code, not only in scripts.

Inference / likely intent:
- The project values "it works after clone" developer experience, even if that makes initialization more implicit than in a stricter production setup.
