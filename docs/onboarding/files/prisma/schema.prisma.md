# `prisma/schema.prisma`

## What This File Is For
This file defines the persistent data model for the whole application.

It is the schema for Prisma, which means it is both:
- a database modeling file
- a contract file that shapes the generated TypeScript client

In practical terms, this is where the application says which entities exist, how they relate, and which invariants the database should help enforce.

## Why This File Matters
This is one of the best files for learning the codebase because almost every major concept appears here first.

Broader concepts it teaches:
- how product concepts become relational models
- how to separate containers from entries, such as topics versus posts
- how moderation, permissions, and notifications become data rather than ad hoc flags in code
- how denormalized counters and history tables support fast reads and auditability

## Key Exports / Main Units
This file does not export functions, but its main units are important:

- `enum` blocks
  - Define stable domain vocabularies such as roles, notification types, moderation actions, and topic state.
- `model User`
  - Central identity record with trust counters, moderation state, roles, sessions, preferences, and authored content.
- `model Category`, `model Topic`, `model Post`
  - Core discussion hierarchy.
- `model TrustLevel`, `model UserTrustHistory`
  - Encode trust rules and a history of promotions/demotions.
- `model Notification`
  - Stores user-specific event side effects.
- `model PrivateMessageThread`, `model MessageParticipant`, `model PrivateMessage`
  - Messaging subsystem.
- `model Flag`, `model ModerationAction`, `model AuditLog`
  - Moderation and accountability subsystem.

## How It Works
The schema is organized around a few clusters.

### Identity And Access
`User`, `Session`, `Role`, `Permission`, `UserRole`, and related tables define:
- who a user is
- how they log in
- which permissions come from which roles

The important design idea is that roles and permissions are data, not just hardcoded checks.

### Community Content
`Category`, `Topic`, `Post`, `PostRevision`, `Tag`, `TopicTag`, `Reaction`, and `Bookmark` define the forum itself.

Important shape:
- a topic contains many posts
- the first post is still a post
- post edits are versioned in `PostRevision`
- likes are represented as `Reaction` rows rather than just a counter

That means counters such as `likeCount` are convenience data, not the source of truth.

### Moderation And Visibility
Moderation is not a single boolean. The schema distinguishes:
- user suspension or silence
- post hidden versus deleted versus staff-only
- flagged content
- formal moderation actions
- audit logs

That distinction matters because "removed from normal readers" is not always the same as "gone forever."

### Trust And Reputation
`TrustLevel` defines thresholds.
`User` stores current counters and current trust level.
`UserTrustHistory` stores transitions.

This is a classic pattern: current state for fast reads, history for traceability.

### Messaging And Notifications
The messaging system uses:
- a thread table
- a participant join table
- a message table

Notifications are separate. Messaging creates notifications, but the notification model is more general.

## How It Connects To Other Files
Inbound relationships:
- Every service in `src/lib/*` depends on this schema indirectly through Prisma queries.
- Tests and seed data assume the relations and enums defined here.

Outbound relationships:
- Prisma generates the typed client in `src/generated/prisma`.
- Permission logic in `src/lib/permissions.ts` assumes certain user relations exist.
- Core services such as `src/lib/forum-core.ts` and `src/lib/moderation.ts` rely on the meaning of these columns.

## Important Design Choices
- Separate `Topic` and `Post`
  - Simpler lifecycle management and better alignment with "topic metadata plus many entries."
- Explicit join tables like `TopicTag`, `CategoryMembership`, `CategoryModerator`
  - More verbose than implicit relations, but clearer when the relation itself has meaning.
- Denormalized counters on `User`, `Topic`, and `Post`
  - Faster reads, but they increase consistency risk during writes.
- History and audit tables
  - Adds complexity, but it supports moderation safety and reviewability.

## Things A Junior Dev Should Notice
- A lot of business rules are hinted at here but not enforced here. The code still has to apply them correctly.
- Uniqueness constraints such as reaction uniqueness and bookmark uniqueness are part of the correctness story.
- The schema includes several "nullable state" columns. Reviewers should always ask whether each null means "not applicable," "not yet," or "cleared."
- The `Notification` table uses `dedupeKey`, which is a sign the application expects repeated events and needs idempotency help.

## Code Review Lens
If this file were in a pull request, focus on:
- whether new fields preserve existing semantics
- whether indexes match expected query patterns
- whether relations encode deletion behavior intentionally
- whether a new state should really be a new enum value instead of another nullable column
- whether counters or history tables also need updates elsewhere in the codebase

Easy-to-miss risks:
- adding a field without updating read filters
- changing a relation without updating seed data or tests
- collapsing distinct moderation states into a simpler but less expressive model

## Common Change Scenarios
- Add a new moderation action
  - Also inspect `src/lib/moderation.ts`, validators, admin/moderation UIs, and tests.
- Add a new notification type
  - Also inspect `src/lib/forum-core.ts`, `src/lib/messages.ts`, notification pages, and API serialization.
- Add a new trust metric
  - Also inspect `src/lib/forum-core.ts`, seed/bootstrap defaults, and tests.
- Add a new visibility rule
  - Also inspect `src/lib/permissions.ts`, category/topic query flows, and any search endpoints.

## Suggested Exercises
- Identify which tables represent source-of-truth facts and which store denormalized summaries.
- Explain why `Topic` does not have a `body` column.
- Find three places where the schema supports auditability or recoverability.
- Propose one schema addition for "solved answers" and list the code areas it would affect.

## Observed Facts vs Inference
Observed from code:
- Topics and posts are separate tables.
- Moderation, notifications, trust, and messaging are all persisted as first-class data.
- Several uniqueness constraints protect toggle-like features.

Inference / likely intent:
- The design prefers explicit, auditable state over hidden implicit behavior.
- The schema aims for a realistic forum domain, not just a minimal message board.
