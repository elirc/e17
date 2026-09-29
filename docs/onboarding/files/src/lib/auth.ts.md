# `src/lib/auth.ts`

## What This File Is For
This file owns authentication and session-related behavior.

It is a domain service plus framework adapter mix. It handles user registration, login, logout, password resets, email verification, and current-user lookup for server-rendered pages.

## Why This File Matters
Authentication affects almost every other part of the app.

Broader concepts it teaches:
- cookie-backed session handling in Next.js
- how to shape a "current user" object that is rich enough for authorization
- how auth flows interact with persistence, framework redirects, and downstream permission checks

## Key Exports / Main Units
- `CurrentUser`
  - The rich user type loaded with relations needed by authorization logic.
- `getCurrentUser()`
  - Reads the session cookie, resolves the session, loads the related user, and caches the result.
- `requireUser()`
  - Redirects to login when unauthenticated.
- `requireStaffUser()`
  - Redirects away when the authenticated user is not staff.
- `registerUser()`
  - Creates a member account, default preferences, member role, verification token, and session.
- `loginUser()`
  - Authenticates by email or username and creates a session.
- `logoutUser()`
  - Deletes the session and clears the cookie.
- `verifyEmail()`, `requestPasswordReset()`, `resetPassword()`
  - Token-based account lifecycle helpers.
- `publicUser()`
  - Safe-ish public projection for user data.

## How It Works
The file builds around one core idea: many parts of the app need the same enriched user object.

### Session Resolution
`getCurrentUser()`:
- ensures bootstrap data exists
- reads the session cookie
- loads the session and its related user
- clears stale or expired sessions
- returns a user with roles, permissions, preferences, and category memberships already loaded

The `cache()` wrapper matters because server-rendered pages may ask for the current user more than once during one render.

### Registration
`registerUser()`:
- validates input
- checks for duplicate email or username
- creates the user and preferences in a transaction
- attaches the member role
- creates a verification token
- creates a session immediately

That last step is a product choice. A user can be logged in before verification is complete.

### Login
`loginUser()`:
- validates the identifier/password payload
- looks up by email or username
- verifies the bcrypt hash
- creates a fresh session row and cookie

### Token Flows
Verification and password reset are modeled as database tokens with expiry times. The code deletes old tokens before creating new ones, which reduces ambiguity.

## How It Connects To Other Files
Inbound relationships:
- pages and server actions call `getCurrentUser()`, `requireUser()`, or `requireStaffUser()`
- API routes call auth helpers for session-aware behavior

Outbound relationships:
- depends on `src/lib/db.ts` for persistence
- depends on `src/lib/bootstrap.ts` for baseline data
- depends on `src/lib/permissions.ts` for some higher-level checks
- depends on `src/lib/validators.ts` for register/login contracts

## Important Design Choices
- Rich current-user object
  - Simpler downstream authorization checks.
  - More expensive to load than a bare user row.
- Cookie-backed sessions stored in the database
  - Easier revocation and inspection than purely stateless tokens.
- Immediate login after registration
  - Good UX.
  - Requires the rest of the app to decide how much unverified users may do.
- Redirect-based guards for page flows
  - Good for server-rendered UX.
  - Different from API route behavior, which must return JSON errors instead.

## Things A Junior Dev Should Notice
- `CurrentUser` is not just `User`. It intentionally includes relations that permission logic depends on.
- Auth and authorization are related but not the same. This file mostly handles identity and access preconditions, not all feature-specific permission rules.
- Some helpers throw errors, while others redirect. That distinction matters when choosing them.

## Code Review Lens
Focus on:
- session lifecycle correctness
- token expiry handling
- whether public projections omit sensitive fields
- whether new flows load enough relations for downstream checks
- whether password and token operations remain one-way and ephemeral

Easy-to-miss risks:
- returning too much user data from an API
- adding a new protected page that uses `getCurrentUser()` instead of `requireUser()`
- changing the session shape without updating cookie handling

## Common Change Scenarios
- Add OAuth or another login path
  - Also inspect session creation, user provisioning, and public user serialization.
- Tighten what unverified users can do
  - Also inspect permission helpers and forum service write paths.
- Add profile fields to user responses
  - Also inspect `publicUser()` and API serialization.

## Suggested Exercises
- Trace a successful login from credentials to cookie creation.
- Explain why `getCurrentUser()` needs roles and category memberships included.
- Identify one place where using `requireUser()` would be wrong and an API-style error would be better.

## Observed Facts vs Inference
Observed from code:
- Sessions are stored in the database and keyed by a cookie token.
- Registration creates both a member role assignment and a verification token.
- Current-user lookup eagerly loads several relations.

Inference / likely intent:
- The team wants one reusable authenticated-user shape so that authorization logic stays simple in the service layer.
