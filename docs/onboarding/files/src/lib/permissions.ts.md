# `src/lib/permissions.ts`

## What This File Is For
This file contains reusable authorization helpers.

It is a policy helper module. It does not own every permission decision in the app, but it owns the common building blocks that service code reuses.

## Why This File Matters
Permission logic is one of the easiest places to create security bugs through duplication or "almost the same" rules.

Broader concepts it teaches:
- how to centralize repeated authorization checks
- the difference between role-based checks and context-specific checks
- how seemingly simple helpers depend on richer loaded user data

## Key Exports / Main Units
- `getRoleKeys()`
  - Converts the user's role relations into a set of role keys.
- `hasRole()`
  - Generic role membership helper.
- `hasPermission()`
  - Generic permission membership helper.
- `isStaff()`
  - Convenience helper for admin/moderator/staff grouping.
- `isSuspended()`, `isSilenced()`
  - Moderation-state helpers.
- `canViewCategory()`
  - Core category visibility rule.
- `canModerateCategory()`
  - Determines whether a user can moderate a category.
- `canPostInCategory()`
  - Combines visibility, moderation status, and trust-level posting rules.
- `canCreateTags()`, `canSendPrivateMessages()`
  - Feature-gating helpers.

## How It Works
The file accepts a lightweight user shape rather than a concrete Prisma model type. That is a deliberate design choice.

It checks permission in layers:
- broad role membership
- explicit permission membership
- contextual relations such as category memberships or category moderators
- moderation status such as suspension or silence
- trust-level thresholds

The most important helper is `canViewCategory()` because it influences many other read paths.

Observed from code:
- public categories are visible to everyone
- members-only categories require authentication
- private categories require membership or moderator relationship unless the user has a bypass permission

## How It Connects To Other Files
Inbound relationships:
- `src/lib/auth.ts` uses staff helpers.
- `src/lib/forum-core.ts`, `src/lib/messages.ts`, `src/lib/moderation.ts`, and UI shell logic reuse these helpers.

Outbound relationships:
- depends on role and permission enums from generated Prisma enums
- depends on callers having preloaded the right relations on the user object

## Important Design Choices
- Lightweight structural typing for the user argument
  - Flexible and reusable.
  - Requires callers to load the necessary relations correctly.
- Policy helpers separated from service logic
  - Reduces duplication.
  - Still leaves some resource-specific checks inside services where more context exists.

## Things A Junior Dev Should Notice
- This file is not the whole security model. Services still need resource-specific checks.
- A helper can return the wrong answer if the caller forgot to load needed relations.
- Role checks and permission checks both exist. That usually means the system wants some room to evolve beyond simple role names.

## Code Review Lens
Focus on:
- correctness of allow/deny logic
- whether a helper is too broad or too narrow
- whether the helper assumes relations that callers may not have loaded
- whether a new rule belongs here or should stay resource-specific in a service

Easy-to-miss risks:
- treating "authenticated" as equivalent to "allowed"
- forgetting that silenced users may still be able to read
- broadening a helper and accidentally changing many call sites at once

## Common Change Scenarios
- Add a new capability gate such as uploads or polls
  - Also inspect validators, UI gating, and service-layer enforcement.
- Change private-category behavior
  - Also inspect category reads, topic reads, search behavior, and API routes.
- Add a new staff role
  - Also inspect bootstrap defaults and any explicit role lists.

## Suggested Exercises
- Explain the difference between `hasRole()` and `hasPermission()` in this codebase.
- Trace one feature gate, such as private messaging, from helper to service to UI.
- Identify which user relations `canViewCategory()` depends on.

## Observed Facts vs Inference
Observed from code:
- Category visibility uses a mix of permissions, authentication state, and membership relations.
- Some feature gates depend on both permission membership and trust level.

Inference / likely intent:
- The team wants flexible authorization rules without moving to a much heavier policy engine.
