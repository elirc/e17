# `src/lib/moderation.ts`

## What This File Is For
This file owns moderation queue reads and moderation actions.

It is a domain service for staff operations. It handles both reviewing flagged content and applying staff decisions to users, posts, and topics.

## Why This File Matters
Moderation code is where correctness, safety, and auditability matter most.

Broader concepts it teaches:
- multi-target domain actions
- staff-only workflows
- the difference between reversible and irreversible state changes
- coupling business actions to audit logs and notifications

## Key Exports / Main Units
- `getModerationQueue()`
  - Loads open/reviewing flags with enough related data for staff review.
- `performModerationAction()`
  - Applies a validated moderation action to the appropriate target and records the result.

## How It Works
The file starts by checking whether the caller is staff.

### Queue Read
`getModerationQueue()` loads flags with rich related data:
- reporter
- flagged post and its author/topic/category
- flagged topic
- flagged message and sender

This is a review-oriented read model, not a minimal one.

### Action Execution
`performModerationAction()`:
- validates the action payload
- rejects non-staff callers
- branches by action type
- updates the relevant record
- optionally updates the related flag to resolved
- creates a `ModerationAction` record
- writes an audit log
- may notify the affected user

The function handles several target classes in one place:
- posts
- topics
- users

That centralization is useful for consistency, but it also makes the function easy to grow unwieldy.

## How It Connects To Other Files
Inbound relationships:
- moderation page
- moderation API route
- server action for moderation submission
- tests for moderation safety

Outbound relationships:
- depends on `permissions.ts` staff helpers
- depends on `validators.ts` for the action payload
- writes to audit logs and notifications
- changes post/topic/user state defined by the schema

## Important Design Choices
- One dispatcher function for many moderation actions
  - Easy to find moderation behavior.
  - Harder to keep small and simple over time.
- Explicit `ModerationAction` and `AuditLog` writes
  - Stronger accountability.
  - More write-side complexity.
- User-facing notifications for some staff actions
  - More transparent.
  - Requires careful preference handling and message wording.

## Things A Junior Dev Should Notice
- "Hide post," "delete post," and "recover post" are different operations with different semantics.
- Some actions affect only content state. Others affect user ability to participate.
- The function resolves flags as part of some actions, which means moderation state is distributed across multiple tables.

## Code Review Lens
Focus on:
- whether the right target record is being mutated
- whether the action is reversible where it should be
- whether related flags are resolved correctly
- whether user notifications and audit logs are preserved
- whether category moves or topic state changes need extra permission nuance

Easy-to-miss risks:
- resolving the wrong flag
- mutating content without creating an audit trail
- forgetting that some moderation actions should notify the affected user

## Common Change Scenarios
- Add a new moderation action
  - Also inspect schema enums, validators, moderation UI, and tests.
- Change suspension duration rules
  - Also inspect user visibility and posting permission helpers.
- Add moderator notes or richer moderation metadata
  - Also inspect audit logging and admin read models.

## Suggested Exercises
- Compare "hide post" and "delete post" and explain why both exist.
- Trace a `SILENCE_USER` action through all tables it changes.
- Propose one refactor that would make the big action dispatcher easier to review.

## Observed Facts vs Inference
Observed from code:
- Staff actions mutate primary records and also create moderation/audit records.
- User notifications are emitted for some account-level moderation actions.

Inference / likely intent:
- The team values moderation safety and traceability enough to keep explicit state history rather than relying on silent direct edits.
