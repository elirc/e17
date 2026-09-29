# `src/app/api/auth/[action]/route.ts`

## What This File Is For
This file is an HTTP route adapter for auth-related API calls.

It is not the place where auth rules are invented. It translates HTTP requests into calls to the auth service in `src/lib/auth.ts`, then translates results and failures back into API responses.

## Why This File Matters
This file is worth studying because it teaches an important architectural habit in modern full-stack apps: keep transport concerns thin and keep business rules elsewhere.

For a junior developer, it also shows:
- how dynamic API route segments are dispatched
- how route handlers should stay small and predictable
- how response helpers create consistency across endpoints

## Key Exports / Main Units
- `GET`
  - Handles the `/api/auth/me` read path.
  - Returns the currently authenticated user, or `null`.
- `POST`
  - Handles several action-style auth endpoints behind one dynamic segment.
  - Dispatches to registration, login, logout, email verification, forgot-password, and reset-password flows.

## How It Works
The route uses Next.js dynamic params, so the actual behavior depends on `action`.

### GET path
The `GET` handler only supports `me`.
- It reads `action` from `context.params`.
- If the action is anything other than `me`, it returns `404`.
- It calls `getCurrentUser()`.
- It serializes the user with `serializeUser()` before returning JSON.

The serialization step matters. It creates a stable API-facing shape instead of leaking the raw Prisma object directly.

### POST path
The `POST` handler parses the JSON body and switches on `action`.

Supported actions observed in code:
- `register`
- `login`
- `logout`
- `verify-email`
- `forgot-password`
- `reset-password`

Each case is a small adapter:
- call the corresponding service in `src/lib/auth.ts`
- shape the result
- return `ok(...)`

Two details are easy to miss:
- `request.json()` is wrapped in `.catch(() => ({}))`, so malformed or empty JSON does not crash the handler immediately.
- Registration and forgot-password return tokens in the response. That is convenient for local/demo workflows, but a reviewer should treat it as security-sensitive behavior.

### Error handling
Both handlers wrap work in `try/catch` and delegate formatting to `fail(...)`.

Observed from code:
- `GET` calls `fail(error, 500)`.
- `POST` calls `fail(error)` and relies on helper defaults.

That small difference is worth noticing because inconsistent status mapping is a common source of confusing API behavior.

## How It Connects To Other Files
Inbound relationships:
- Called by browser clients, tests, or other API consumers hitting `/api/auth/...`.

Outbound relationships:
- `src/lib/auth.ts` provides the actual auth flows.
- `src/lib/api.ts` provides `ok`, `fail`, and `serializeUser`.
- Session cookie behavior is indirectly controlled by the auth service, not by this route.

Important contract:
- This route assumes auth service functions throw meaningful errors or return structured results that `fail(...)` can translate.

## Important Design Choices
- Dynamic action routing instead of one file per auth action.
  - Simpler for a small app.
  - Slightly harder to scale if auth flows become very different.
- Thin route handlers.
  - Good for reuse and testability.
  - Forces discipline: business logic should not slowly drift into the route.
- Explicit serialization.
  - Reduces accidental data exposure.
  - Makes API responses less tightly coupled to Prisma includes.

## Things A Junior Dev Should Notice
- `logout` still goes through `POST`, even though it feels simple. That is normal because it changes server-side session state.
- `GET /me` returns `null` for anonymous users rather than throwing. That is a product/API choice, not a universal rule.
- Returning verification or reset tokens is safe only in very limited environments. If this app moved toward production use, that behavior would deserve re-review.

## Code Review Lens
If this file appears in a pull request, focus on:
- whether new actions belong here or should live in a separate route
- whether request parsing is validated before reaching service code
- whether response shapes leak too much internal data
- whether auth failures and permission failures map to the right status codes
- whether sensitive tokens or user details are being exposed for convenience

Subtle bugs a junior reviewer might miss:
- adding a new action string in one client path but forgetting to support it here
- swallowing malformed JSON and then producing misleading validation errors later
- changing `serializeUser` inputs so the route returns a shape clients do not expect

## Common Change Scenarios
- Add OAuth login support.
  - Inspect `src/lib/auth.ts`, any callback routes, session creation, and response serialization.
- Change the `/me` payload.
  - Inspect `serializeUser`, page loaders that depend on the current shape, and tests.
- Tighten password-reset behavior.
  - Inspect token storage, expiry logic, and whether tokens should still be returned from the API.
- Split this file into multiple routes.
  - Inspect callers first so you do not silently break clients that rely on current URLs.

## Suggested Exercises
- Trace the `login` path from this file into `src/lib/auth.ts` and identify where the session cookie is actually created.
- Explain why `serializeUser()` is safer than returning the raw service result directly.
- Propose one test that verifies unsupported `action` values return `404`.
- Identify one field that would be dangerous to expose accidentally in the `/me` response.

## Observed Facts vs Inference
Observed from code:
- The route supports one `GET` action (`me`) and several `POST` actions.
- Business logic is delegated to `src/lib/auth.ts`.
- Responses are wrapped with `ok(...)` and `fail(...)`.

Inference / likely intent:
- The project prefers a compact auth API surface for a small monolith.
- The team likely expects auth rules to stay centralized in the auth service rather than drift into transport code.
