# `src/test/forum.test.ts`

## What This File Is For
This file contains the main behavior-focused test suite for the application.

It is an integration-style service-layer test file. It verifies critical business rules against a real SQLite database shape rather than purely mocking everything.

## Why This File Matters
This file teaches what the codebase considers important enough to protect.

Broader concepts it teaches:
- testing invariants instead of only UI snapshots
- building realistic domain fixtures
- protecting authorization, lifecycle, notification, moderation, trust, and visibility boundaries

## Key Exports / Main Units
This file does not export reusable production code, but its main units are:
- test database setup helpers
  - `initializeTestDatabase()`, `clearData()`, `resetDatabase()`
- fixture helpers
  - `createUser()`, `createCategory()`, `loadCurrentUser()`
- six major tests
  - category permission boundaries
  - topic/post lifecycle
  - notification generation
  - moderation effects
  - trust-level gating
  - private-message visibility

## How It Works
The file uses a real SQLite test database initialized from `prisma/init.sql`.

The reset flow:
- ensures the schema exists
- clears user-generated tables
- re-runs runtime bootstrap defaults

Then each test builds only the data it needs.

That is a strong pattern because:
- it keeps tests isolated
- it avoids depending too heavily on the demo seed
- it exercises the real service layer with real persistence

The tests mostly call service functions directly rather than hitting pages or HTTP routes. That matches the architecture: the services are where the important rules live.

## How It Connects To Other Files
Inbound relationships:
- local test command runs this file through Vitest

Outbound relationships:
- depends on the real Prisma schema and database client
- depends on bootstrap logic, forum services, messaging services, and moderation services
- implicitly documents which behaviors the team considers critical

## Important Design Choices
- Service-level integration tests instead of mostly mocked unit tests
  - Better for rule confidence.
  - Slower and heavier than isolated unit tests.
- Helpers that create realistic `CurrentUser` shapes
  - Important because permission helpers depend on loaded relations.
- Direct table cleanup instead of fully reseeding each test
  - Faster.
  - Requires careful deletion order.

## Things A Junior Dev Should Notice
- The tests tell you what the architecture considers "must not break."
- Permission and visibility behaviors are tested directly, which is a clue that those are high-risk areas.
- The helpers intentionally mirror the production user include shape. That is not accidental.

## Code Review Lens
If this file changed in a PR, focus on:
- whether new assertions still reflect intended behavior rather than implementation quirks
- whether setup helpers are realistic
- whether a new feature should add another test here or in a new test file
- whether the tests protect invariants or only superficial output

Easy-to-miss risks:
- making fixtures too magical and hiding the rule under test
- asserting on the wrong layer, such as checking a derived counter when the real invariant is visibility
- letting tests pass while important side effects are no longer exercised

## Common Change Scenarios
- Add a new permission rule
  - Also inspect whether the category/PM/moderation tests should expand.
- Add a new side effect like a notification type
  - Also inspect whether the notification test should cover it.
- Change trust thresholds or counters
  - Also inspect the trust recalculation test and bootstrap defaults.

## Suggested Exercises
- For each test, state the invariant it protects in one sentence.
- Identify one important area not yet covered by tests, such as topic search filtering or bookmark behavior.
- Trace how `loadCurrentUser()` mirrors the production auth shape and explain why that matters.

## Observed Facts vs Inference
Observed from code:
- The suite covers permissions, lifecycle, notifications, moderation, trust, and PM visibility.
- Tests call service-layer functions against a real database.

Inference / likely intent:
- The team sees the service layer as the primary correctness boundary and uses tests to defend that decision.
