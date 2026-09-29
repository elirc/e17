# Recommended Reading Order

This reading path is designed for a junior developer who wants fast orientation first, then deeper architectural understanding, then review-ready judgment.

## Stage 1: Learn The Shape Of The System
Read:
- `prisma/schema.prisma`
- `src/lib/db.ts`
- `src/lib/bootstrap.ts`

Why this stage comes first:
- Before reading request flows, you need to know what the system can store and what baseline data it assumes exists.

What to learn:
- The core entities.
- Which records are reference data versus user-generated content.
- How the app gets a Prisma client.
- Why roles, permissions, trust levels, and settings are not hardcoded only in TypeScript.

After this stage, you should understand:
- The main nouns in the system.
- Why topics and posts are separate.
- Why bootstrapping matters for local correctness.

Things to notice:
- The schema mixes content, permissions, notifications, moderation, and auditability.
- That is a clue that this is an integrated monolith, not a set of isolated subsystems.

## Stage 2: Learn Identity, Authorization, And Contracts
Read:
- `src/lib/auth.ts`
- `src/lib/permissions.ts`
- `src/lib/validators.ts`

Why this stage comes before business logic:
- Most interesting business logic depends on who the user is and what they are allowed to do.

What to learn:
- How session cookies are created and resolved.
- How the app constructs a "current user" object with enough related data for authorization checks.
- Where permission logic lives.
- Where transport-level input becomes validated application input.

After this stage, you should understand:
- How login and session lookup work.
- Why pages should not invent their own permission logic.
- Why validation is an architectural boundary, not just a convenience.

Tracing exercise:
- Trace a login from form submission to session cookie creation.
- Trace one permission question such as "can this user post in this category?" through the stack.

## Stage 3: Learn The Core Forum Behavior
Read:
- `src/lib/forum-core.ts`
- `src/lib/messages.ts`
- `src/lib/moderation.ts`
- `src/lib/admin.ts`

Why this stage is the real center:
- These files contain the main business rules and most of the multi-step coordination.

What to learn:
- How reads are shaped for pages.
- How writes use validation, authorization, transactions, counters, and side effects.
- How trust recalculation is coupled to participation updates.
- How messages and moderation are treated as related but separate domains.

After this stage, you should understand:
- Where to add a new forum rule.
- Which operations are simple reads versus risky multi-write flows.
- Why audit logs and notifications are part of the business logic, not just add-ons.

Tracing exercises:
- Trace "create topic" from input validation to persistence and side effects.
- Trace "like post" through counters, notification creation, and trust recalculation.
- Trace a moderation action from queue resolution to post/user state updates.

## Stage 4: Learn The Server Adapters
Read:
- `src/app/actions.ts`
- `src/app/api/auth/[action]/route.ts`
- `src/app/api/topics/[slug]/route.ts`

Why this stage comes after services:
- These files make more sense once you already know that they are adapters, not the system's source of truth.

What to learn:
- The difference between server actions and JSON routes in this codebase.
- How revalidation and redirects are handled.
- Which pieces of authorization are repeated at the adapter level and which are delegated to services.

After this stage, you should understand:
- How a form POST differs from an API request in this app.
- Why keeping adapters thin improves maintainability.
- What kinds of bugs happen when adapters start owning too much business logic.

Tracing exercise:
- Compare the topic detail page flow with the topic JSON route flow. Identify what behavior they share by going through services and what differs at the transport layer.

## Stage 5: Learn The Main UI Composition
Read:
- `src/app/t/[slug]/page.tsx`
- `src/components/forum/composer.tsx`

Why this stage is later:
- By now, you can read the UI without confusing rendering code with domain rules.

What to learn:
- How a server-rendered page composes service results into actions and forms.
- How the app mixes server rendering with a small client-side component for preview/autosave.
- How page-level data structures are tailored for rendering, not for raw database reuse.

After this stage, you should understand:
- How one user-visible flow is assembled end to end.
- Where UI state stops and server truth begins.
- Why even "simple" UI changes can affect permission or state assumptions.

Tracing exercise:
- Trace a reply from the composer textarea to the new rendered post.
- Trace the `path` hidden field through action handlers and explain why it exists.

## Stage 6: Learn How The Team Verifies Behavior
Read:
- `src/test/forum.test.ts`
- `prisma/seed.ts`

Why this stage is last:
- Tests and seeds are easier to judge once you already understand the intended behavior.

What to learn:
- Which behaviors the current codebase treats as critical.
- How test setup mirrors real database state closely enough to be useful.
- How seeded data communicates expected product behavior and demo assumptions.

After this stage, you should understand:
- Which boundaries the current test suite protects.
- Which important areas are still under-tested.
- How to add a new test when you change a domain rule.

Suggested checkpoint:
- You should be able to name the 3-5 most important invariants in the app and say where they are enforced.

## Suggested Tracing Exercises

### Exercise 1: Trace One Request From Entry Point To Persistence
Use the topic reply flow:
- `src/app/t/[slug]/page.tsx`
- `src/app/actions.ts`
- `src/lib/forum-core.ts`
- `prisma/schema.prisma`

Questions to answer:
- Where is the input validated?
- Where is authorization checked?
- Where are side effects triggered?
- Which database rows change?

### Exercise 2: Trace One Permission Check Through The Stack
Use category visibility:
- `src/lib/auth.ts`
- `src/lib/permissions.ts`
- `src/lib/forum-core.ts`
- one page or API route that consumes the result

Questions to answer:
- What data has to be preloaded on the user object for the check to work?
- Which checks are for convenience versus security?

### Exercise 3: Trace One Async Side Effect
Use liking a post:
- `src/app/actions.ts`
- `src/lib/forum-core.ts`
- notifications and trust recalculation paths

Questions to answer:
- What changes if the reaction already exists?
- Which counters can drift if a future edit forgets one of the writes?

### Exercise 4: Trace One Moderator Workflow
Use hide-post or silence-user:
- moderation page
- action or API route
- `src/lib/moderation.ts`
- `src/lib/permissions.ts`

Questions to answer:
- Which data changes are visible to normal users immediately?
- Which actions are auditable?
- Which states should remain recoverable?
