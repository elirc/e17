# Codebase Map

## What Kind Of Application This Is
This repository contains a modern full-stack web forum built with Next.js, React Server Components, Prisma, and SQLite.

Observed from code:
- It supports authentication, sessions, categories, tags, topics, posts, notifications, private messages, moderation actions, trust levels, and admin views.
- It serves both HTML pages and JSON API endpoints from the same application.
- It stores domain state in SQLite through Prisma.

Inference / likely intent:
- The project is optimized for shipping a coherent MVP quickly by keeping UI, API, and domain logic in one repo and one deployable app.
- It is using a "thin adapters, thicker service layer" style to reduce duplication between forms, pages, and API routes.

## Major Architectural Layers
The code is easiest to understand as five layers.

### 1. Persistence And Domain Shape
Primary files:
- `prisma/schema.prisma`
- `src/lib/db.ts`
- `src/lib/bootstrap.ts`

Responsibility:
- Define the data model.
- Create the database client.
- Seed or guarantee baseline reference data such as roles, permissions, trust levels, and site settings.

### 2. Core Domain Services
Primary files:
- `src/lib/auth.ts`
- `src/lib/permissions.ts`
- `src/lib/validators.ts`
- `src/lib/forum-core.ts`
- `src/lib/messages.ts`
- `src/lib/moderation.ts`
- `src/lib/admin.ts`

Responsibility:
- Implement business rules.
- Validate incoming data.
- Enforce authorization.
- Coordinate multi-step writes, notifications, and audit logging.

This is the most important layer in the repo.

### 3. Server Adapters
Primary files:
- `src/app/actions.ts`
- `src/app/api/**/route.ts`
- `src/lib/api.ts`

Responsibility:
- Convert form submissions or HTTP requests into calls into the service layer.
- Handle redirects, JSON responses, and revalidation.

These files are intentionally thinner than the service layer.

### 4. Page Composition And UI
Primary files:
- `src/app/layout.tsx`
- `src/components/app-shell.tsx`
- `src/app/page.tsx`
- `src/app/t/[slug]/page.tsx`
- `src/app/c/[slug]/page.tsx`
- `src/components/forum/composer.tsx`

Responsibility:
- Assemble server data into pages.
- Render forms that post back into server actions.
- Hold small amounts of client-side UI state where needed.

### 5. Developer Workflow And Verification
Primary files:
- `prisma/seed.ts`
- `scripts/reset-db.mjs`
- `src/test/forum.test.ts`

Responsibility:
- Make the app reproducible locally.
- Seed believable demo data.
- Protect the most important behavioral boundaries with tests.

## Major Runtime Boundaries
These are the main boundaries a junior developer should keep in mind.

### Browser UI
- React components render pages and forms.
- Most pages are server-rendered.
- A small number of components, such as the composer, run on the client for local interactivity.

### Server Action Boundary
- Forms in page components submit to functions in `src/app/actions.ts`.
- Those actions usually call a service in `src/lib/*`.
- They often end with `revalidatePath()` and `redirect()`.

### HTTP API Boundary
- JSON routes under `src/app/api/**` expose similar capabilities for programmatic callers.
- These routes mostly reuse the same service layer as the server actions.

### Domain Service Boundary
- Files in `src/lib/*` own validation, authorization, and business rules.
- This is where cross-entity coordination happens.

### Database Boundary
- Prisma is the only database access layer in the app.
- The code generally keeps SQL details hidden behind Prisma queries and transactions.

### Initialization Boundary
- `ensureForumBootstrapped()` lazily guarantees reference data exists.
- This is unusual but important: some runtime requests can cause baseline role/permission/trust records to be created if they are missing.

## Important Directories

### `prisma/`
- Owns the persistent domain model and seed data.
- Start here if you want to understand what the system can represent.

### `src/lib/`
- Owns the application's real behavior.
- If you want to know "where does the rule live?" the answer is usually here.

### `src/app/`
- Owns Next.js pages, layouts, API routes, and server actions.
- This is the entry-point layer, not the main business-logic layer.

### `src/components/`
- Owns reusable UI building blocks.
- Most components are presentational, but `forum/composer.tsx` is worth studying because it contains client-side behavior.

### `src/test/`
- Owns behavior-level verification for critical flows.
- The current suite focuses more on services than on page rendering.

### `scripts/`
- Owns small developer workflow helpers.
- In this repo, the reset script is part of the local database lifecycle story.

## How Data Flows Through The App
The common path is:

1. A user loads a page under `src/app/**`.
2. The page reads session/user state through `getCurrentUser()` or `requireUser()`.
3. The page calls a service such as `getHomepageData()`, `getCategoryPage()`, or `getTopicPage()`.
4. The service reads Prisma models, applies permission rules, and returns a page-shaped object.
5. The page renders UI and forms from that object.
6. When the user submits a form, the request goes to a server action in `src/app/actions.ts` or a JSON route in `src/app/api/**`.
7. That adapter parses transport-level inputs and calls a service function.
8. The service validates input with Zod, checks authorization, performs Prisma writes, may create notifications or audit logs, and returns a result.
9. The adapter revalidates relevant paths or returns JSON.

Concrete example:
- Topic reply flow:
  - UI form in `src/app/t/[slug]/page.tsx`
  - server action `createReplyAction`
  - service `createReply` in `src/lib/forum-core.ts`
  - notification side effects in the same service
  - topic page revalidation and redirect back to the new post anchor

## Key Concepts And Invariants

### Topics And Posts Are Separate
Observed from code:
- A topic is the container.
- The opener is still stored as a normal post with `isTopicStarter = true`.

Why it matters:
- Changes to topic metadata and changes to post content are not the same thing.
- Reviewers should watch for logic that accidentally assumes "topic body" lives on the topic row.

### Permissions Are Server-Enforced
Observed from code:
- UI hides or shows actions.
- Actual enforcement happens in `permissions.ts`, `auth.ts`, and service functions.

Why it matters:
- UI checks are convenience.
- Service-layer checks are security.

### Trust Level Is Derived From Activity
Observed from code:
- `deriveTrustLevel()` calculates level from counters.
- `recalculateTrustLevel()` updates both the user record and trust history.

Why it matters:
- Any code that increments participation counters may indirectly change permissions.

### Notifications Are User-Specific And Dedupe-Aware
Observed from code:
- Notification records include `userId`, optional actor/topic/post links, and `dedupeKey`.

Why it matters:
- A side effect can be logically correct but still wrong if it emits duplicates.

### Deleted, Hidden, And Staff-Only Are Different States
Observed from code:
- Posts can be deleted, hidden, or staff-only.
- Topic page visibility filtering treats those states differently for normal viewers and moderators.

Why it matters:
- Reviewers should be careful not to collapse these states into a single boolean.

## Where A Junior Dev Should Be Careful
- Do not put core rules only in pages or API routes. Shared behavior belongs in `src/lib/*`.
- Be careful with counters such as `postsReadCount`, `likesReceivedCount`, and `replyCount`. They affect trust and UI.
- Watch for side effects inside write flows: notifications, audit logs, trust recalculation, and category timestamps.
- Be explicit about who is allowed to see a category, topic, or message thread.
- Remember that server actions redirect, while API routes return JSON. The transport layer differs even when the underlying service is the same.

## Big Picture Risks / Complexity Hotspots

### Cross-Entity Writes
Examples:
- Creating a topic also creates a first post, updates counters, updates category metadata, may create a review flag, and may recalculate trust.
- Liking a post changes reaction rows, post counters, user counters, notifications, and trust levels.

Risk:
- Partial updates or missing side effects create subtle data drift.

### Authorization Spread Across Several Layers
Observed from code:
- Some checks live in `requireUser()`.
- Some live in `permissions.ts`.
- Some live inside services.

Risk:
- A developer may add a new entry point and forget to reuse the deeper checks.

### Read-Side Filtering
Observed from code:
- Topic/category visibility is filtered after queries in some places and during queries in others.

Risk:
- It is easy to expose data accidentally if a new query forgets the same filtering rule.

### Bootstrapping At Runtime
Observed from code:
- `ensureForumBootstrapped()` is called during normal request flows.

Inference / likely intent:
- This keeps local setup simple and reduces "missing reference data" failures.

Risk:
- It can blur the line between initialization code and request-time code.
