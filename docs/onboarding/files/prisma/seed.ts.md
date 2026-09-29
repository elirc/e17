# `prisma/seed.ts`

## What This File Is For
This file populates a local or reset database with realistic demo data.

It is a developer workflow script, not a runtime request handler.

## Why This File Matters
Seed scripts teach a lot about expected product behavior.

Broader concepts it teaches:
- what "normal" data looks like in this app
- which roles and relationships the team expects developers to test with
- how a believable sample dataset can double as executable product documentation

## Key Exports / Main Units
This file does not export reusable functions. Its main unit is:
- `main()`
  - Ensures bootstrapping, creates demo users, categories, tags, a sample topic, a reply, a reaction, a notification, a message thread, and a moderation flag.

## How It Works
The seed flow intentionally sets up several key scenarios:
- an admin user
- a moderator user
- a normal member
- a public category and a private staff category
- category membership and moderation relationships
- a welcome topic with reply references
- a reaction
- a mention notification
- a private message thread
- a moderation queue example

It uses `upsert` heavily so re-running the seed is less destructive.

It also prints login credentials and one sample thread id at the end, which is a small but practical onboarding affordance.

## How It Connects To Other Files
Inbound relationships:
- local setup commands call the seed script after reset

Outbound relationships:
- depends on `ensureForumBootstrapped()`
- depends on the Prisma schema's relations and enums
- creates data that exercises pages, APIs, and moderation views meaningfully

## Important Design Choices
- Seed data is scenario-rich rather than purely minimal
  - Better for onboarding and manual testing.
- Uses the same `prisma` client and enums as the app
  - Reduces drift between script behavior and runtime behavior.
- Mixes `upsert` with `catch(() => null)` for some records
  - Practical for repeatability.
  - Worth reviewing carefully because broad catches can hide real problems.

## Things A Junior Dev Should Notice
- The script is telling you what the "happy-path demo environment" is supposed to look like.
- It demonstrates the intended relationships between roles, categories, moderation, and messaging.
- If a future feature is important, a good seed often includes at least one example of it.

## Code Review Lens
Focus on:
- whether the seed still reflects real product assumptions
- whether repeated runs stay safe and deterministic enough
- whether credentials or sample outputs remain useful for onboarding
- whether broad error swallowing hides legitimate failures

Easy-to-miss risks:
- seed data silently masking schema changes
- creating relationships that no longer reflect actual permission rules

## Common Change Scenarios
- Add a new feature that needs demo data
  - Also inspect pages and tests to see whether the seeded scenario is representative.
- Change trust or moderation behavior
  - Also inspect whether seeded users still exercise the right states.
- Change category/tag rules
  - Also inspect whether the seeded topic still validates.

## Suggested Exercises
- Explain which seed records exist mainly for UI/demo convenience and which exist to teach the domain.
- Run through the seed data mentally and identify how each top navigation item gets meaningful content.
- Propose one additional seeded scenario that would improve onboarding.

## Observed Facts vs Inference
Observed from code:
- The script creates demo users, categories, tags, a topic, a reply, a reaction, a notification, a message thread, and a moderation flag.
- It uses the same enums and bootstrap logic as the app.

Inference / likely intent:
- The seed is serving as both local setup and onboarding support, not just database population.
