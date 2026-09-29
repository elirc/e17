# `src/lib/validators.ts`

## What This File Is For
This file defines Zod schemas for the application's important input shapes.

It is an input-contract module. It translates untrusted request or form data into validated application data.

## Why This File Matters
Validation files can look simple, but they are architectural boundaries.

Broader concepts it teaches:
- separating transport parsing from domain logic
- using validation schemas as shared contracts across pages, actions, and APIs
- making business rules visible at the boundary instead of scattered through code

## Key Exports / Main Units
- `registerSchema`, `loginSchema`
  - Auth-related inputs.
- `createTopicSchema`, `createPostSchema`, `editPostSchema`
  - Core forum write inputs.
- `createCategorySchema`, `createTagSchema`
  - Admin/content-organization inputs.
- `flagSchema`, `moderationActionSchema`
  - Moderation and reporting inputs.
- `messageThreadSchema`, `messageReplySchema`
  - Private messaging inputs.
- `notificationPreferenceSchema`
  - User preference update input.

## How It Works
Each schema does lightweight normalization plus constraint enforcement.

Examples:
- usernames are length-limited and regex-constrained
- topic titles and content have size limits
- moderation actions are restricted to known action names
- some numeric fields use `z.coerce.number()` because form submissions arrive as strings

This is important: the schemas define what the service layer is allowed to assume next.

## How It Connects To Other Files
Inbound relationships:
- `src/lib/auth.ts` uses auth schemas.
- `src/lib/forum-core.ts`, `src/lib/messages.ts`, `src/lib/moderation.ts`, and `src/lib/admin.ts` parse raw input with these schemas.
- `src/app/actions.ts` and API routes indirectly depend on these contracts through the services.

Outbound relationships:
- Feeds validated data into business-logic services.

## Important Design Choices
- Keep schemas in one place
  - Easier reuse and consistency.
  - Can become crowded as the app grows.
- Validate close to service entry points
  - Good for shared behavior across multiple adapters.
- Use coercion for form-friendly fields
  - Practical for HTML forms.
  - Reviewers should watch for surprising coercion semantics.

## Things A Junior Dev Should Notice
- This file is about shape and basic constraints, not full authorization or deep cross-record rules.
- Some business rules still belong in services because they require database reads, such as allowed tags per category.
- A schema change can break both server actions and API routes even if neither file changes.

## Code Review Lens
Focus on:
- whether the schema is strict enough
- whether coercion is safe
- whether a new field needs validation here before service logic uses it
- whether error messages are specific enough for users but not misleading

Easy-to-miss risks:
- letting a new optional field slip through with no bounds
- using `string` where an enum should be enforced
- forgetting to validate array sizes and payload sizes

## Common Change Scenarios
- Add a new field to topic creation
  - Also inspect forms, API routes, service logic, and tests.
- Change trust-level-related numeric limits
  - Also inspect admin forms and service logic that applies deeper rules.
- Add a new moderation action
  - Also inspect enums, moderation service logic, and UI controls.

## Suggested Exercises
- Find one rule that belongs in a schema and one rule that belongs in a service.
- Explain why `minTrustLevelToPost` uses coercion but `visibility` uses an enum.
- Propose one missing validation that would improve robustness.

## Observed Facts vs Inference
Observed from code:
- Most write flows parse raw inputs through Zod before doing database work.
- Some schemas encode product limits such as max tags per topic and max participants per thread.

Inference / likely intent:
- The team wants the service layer to receive already-shaped data so the service code can focus on domain rules rather than string parsing.
