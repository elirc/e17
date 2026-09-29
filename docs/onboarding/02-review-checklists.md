# Review Checklists

These checklists are tailored to this codebase, but they are also reusable for similar full-stack apps with a service layer, server actions, and ORM-backed persistence.

## Business Logic / Services
Look for:
- Whether the function validates input before using it.
- Whether it enforces authorization in the service, not only in the caller.
- Whether all related counters, timestamps, and side effects stay consistent.
- Whether multi-step writes should be wrapped in a transaction.

Common failure modes:
- Updating the main row but forgetting related counters.
- Creating duplicate notifications because no dedupe key was used.
- Adding a new write path that skips trust recalculation.
- Putting transport concerns such as redirects or HTTP shapes into domain code.

Good review questions:
- What invariants does this function preserve?
- If this write partially succeeds, what state becomes inconsistent?
- Is this rule duplicated anywhere else?
- Should this happen inside a transaction?

Subtle bugs a junior dev might miss:
- A function increments likes given but forgets likes received.
- A moderation action updates a post but forgets to resolve the related flag.
- A new page calls a service without loading enough user relations for permission checks to behave correctly.

## API Routes / Controllers
Look for:
- Thin routes that delegate to shared services.
- Clear status codes and stable response shapes.
- Safe handling of unauthenticated and unauthorized callers.
- Avoidance of direct business logic duplication in the route.

Common failure modes:
- Route-specific behavior diverging from server-action behavior.
- Returning internal error details accidentally.
- Performing a write directly in the route without using existing validation or service helpers.

Good review questions:
- Could this endpoint reuse existing service logic?
- Does the route leak data when the caller lacks permission?
- Does the response shape match how clients are likely to consume it?

Subtle bugs a junior dev might miss:
- A `catch` block turning every failure into a 400 even when it should be 401, 403, or 404.
- A GET route using a helper that throws "authentication required," then swallowing it into a confusing generic error.

## Database Schema And Persistence Logic
Look for:
- Clear ownership of foreign keys and relation semantics.
- Constraints that encode important uniqueness or lifecycle rules.
- Indexes on common query paths.
- Soft-delete versus hard-delete intent being preserved.

Common failure modes:
- Adding a field but forgetting how it affects reads and filters.
- Modeling two states as one nullable column and losing meaning.
- Introducing a query pattern that ignores visibility or moderation state.

Good review questions:
- Is this modeled as data because it changes at runtime, or should it be code?
- What queries become slower or harder if this relation changes?
- Does the schema reflect the product distinction between hidden, deleted, and restricted?

Subtle bugs a junior dev might miss:
- A new relation without `onDelete` intent causing orphaned or unexpectedly deleted records.
- A uniqueness rule missing for a toggle-like feature such as reactions or bookmarks.

## Frontend State And UI Behavior
Look for:
- Clear separation between server truth and client convenience state.
- Forms that submit enough hidden context to revalidate or redirect correctly.
- UI gating that improves experience without becoming the only enforcement point.

Common failure modes:
- Client state implying success before the server confirms it.
- Local draft/autosave state using unstable keys and restoring the wrong content.
- Rendering deleted or hidden content because the page assumes the query was already filtered.

Good review questions:
- What is the source of truth for this state?
- Does the UI recover correctly after redirect or refresh?
- If a permission changes between render and submit, what happens?

Subtle bugs a junior dev might miss:
- A hidden field such as `path` or `topicId` going missing and breaking redirect/revalidation behavior.
- A client component reading browser APIs during server render.

## Async Code / Concurrency / Race Conditions
Look for:
- Multiple writes to related records.
- Read-modify-write patterns that can race.
- Dedupe or idempotency strategies for repeated actions.

Common failure modes:
- Double-submitted forms creating duplicate side effects.
- Two writes recalculating counters from stale assumptions.
- Trust recalculation or notification creation running multiple times for the same event.

Good review questions:
- What happens if this action runs twice?
- Can two requests interleave and produce bad counters or stale state?
- Does the code depend on a pre-read that may already be outdated by the time it writes?

Subtle bugs a junior dev might miss:
- Using a "find then create" toggle flow without a uniqueness constraint.
- Incrementing a denormalized counter outside the same transaction as the primary write.

## Auth / Permissions / Security-Sensitive Paths
Look for:
- Server-side authorization checks near the actual protected operation.
- Correct distinction between authentication and authorization.
- Validation before using user-controlled inputs in queries or writes.
- Session, password, and token handling that avoids leaking sensitive values.

Common failure modes:
- Checking "is logged in" but not checking "is allowed."
- Trust-level gating enforced only in the UI.
- Sensitive objects being serialized too broadly in API responses.

Good review questions:
- If I call this entry point directly, what stops me?
- Which permission is actually being enforced here?
- Is the caller allowed to mutate this specific record, not just this general feature?

Subtle bugs a junior dev might miss:
- Topic ownership checks allowing category moves without staff rights.
- Category visibility checks applied on the category page but forgotten on tag search or topic APIs.

## Realtime Or Event-Driven Code
Observed from code:
- There is no dedicated realtime transport such as websockets in this repository today.
- Notifications behave more like write-time event side effects than a separate event bus.

What to look for anyway:
- Every event-like side effect should have a clear source action.
- Notification creation should avoid duplicates and should respect user preferences.

Common failure modes:
- Side effects firing in some write paths but not others.
- Notification preference checks happening in one path and not another.

Good review questions:
- Is the event trigger centralized or duplicated?
- If a similar action exists elsewhere, does it emit the same side effects?

Subtle bugs a junior dev might miss:
- Adding a new post creation path that forgets mention notifications or watched-topic notifications.

## Error Handling And Observability
Look for:
- Useful user-safe error messages.
- Audit logs on sensitive admin or moderation paths.
- Distinguishing expected business-rule errors from unexpected failures.

Common failure modes:
- Returning vague generic errors that make debugging hard.
- Throwing detailed internal errors straight to API consumers.
- Performing sensitive actions without audit coverage.

Good review questions:
- If this fails in production, how will we know what happened?
- Is this an expected user mistake or a system error?
- Should this action be audited?

Subtle bugs a junior dev might miss:
- Successful state change without matching audit log.
- Error responses that reveal whether a resource exists when they should not.

## Types, Contracts, And Validation
Look for:
- Zod schemas or equivalent validation near the input boundary.
- Consistency between form fields, API payloads, and service expectations.
- Domain types carrying enough related data for downstream checks.

Common failure modes:
- Transport adapters constructing shapes that no longer match validators.
- Service code depending on fields that callers forgot to include.
- Optional values becoming "stringly typed" because of form parsing.

Good review questions:
- Where is this input normalized?
- What assumptions does the service make about the caller's data?
- If this contract changes, which entry points break?

Subtle bugs a junior dev might miss:
- A boolean checkbox parsed as `"on"` in one path and `true` in another.
- A service expecting loaded relations and silently misbehaving when given a thinner user object.

## Tests And Missing Test Coverage
Look for:
- Coverage of permission boundaries, lifecycle transitions, and side effects.
- Tests at the service boundary for rules that matter across both UI and API layers.
- Clear setup that mirrors realistic domain state.

Common failure modes:
- Testing only the happy path.
- Tests proving the current implementation rather than the intended invariant.
- No tests for duplicate submissions, visibility boundaries, or moderation recovery flows.

Good review questions:
- What user-visible or security-relevant behavior changed?
- Which invariant should now have a test?
- Does the existing test suite already imply a contract that this change breaks?

Subtle bugs a junior dev might miss:
- Adding a new feature path without updating the trust-level tests.
- Changing visibility logic in a way that only affects one adapter path and not the others.

## Codebase-Specific "Pause And Double-Check" List
- Any change that writes to `Topic`, `Post`, `Reaction`, `Notification`, or trust counters.
- Any new query that returns categories, topics, posts, or threads to end users.
- Any path that creates or resolves moderation state.
- Any change to `CurrentUser` shape or the relations loaded for it.
- Any new entry point that bypasses existing `src/lib/*` services.
