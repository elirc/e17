# `src/lib/forum-core.ts`

## What This File Is For
This file contains the main forum domain logic.

It is the central domain service for:
- topic and category reads
- topic and reply creation
- post editing and recovery
- reactions and bookmarks
- content flags
- notifications
- search
- trust recalculation
- profile-shaped read models

## Why This File Matters
If you only study one application service file, this should probably be it.

Broader concepts it teaches:
- how to keep pages and routes thin while centralizing business rules
- how one user action can update several entities safely
- how read models differ from write models
- how authorization, denormalized counters, notifications, and audits interact

## Key Exports / Main Units
- `deriveTrustLevel()`
  - Pure calculation of trust level from thresholds and user stats.
- `recalculateTrustLevel()`
  - Writes new trust state and history when thresholds are crossed.
- `getHomepageData()`, `getCategoryPage()`, `getTagPage()`, `getTopicPage()`, `getUserProfile()`
  - Read-side functions that prepare page-friendly data.
- `createTopic()`, `createReply()`
  - Core discussion write flows.
- `editPost()`, `deletePost()`, `recoverPost()`
  - Post lifecycle operations.
- `toggleReaction()`, `toggleBookmark()`
  - User engagement toggles.
- `flagContent()`
  - Reporting entry point.
- `getNotifications()`, `markNotification()`, `updateNotificationPreferences()`
  - Notification-related flows.
- `searchForum()`
  - Search entry point.

## How It Works
This file mixes pure helpers, write-side orchestration, and read shaping.

### Read-Side Behavior
Functions like `getHomepageData()` and `getTopicPage()`:
- query Prisma
- apply permission filtering
- shape results for rendering
- sometimes apply read-side side effects such as view count increments or posts-read tracking

That last point matters. Reads here are not always side-effect-free.

### Write-Side Behavior
The write flows follow a pattern:
- validate raw input with Zod
- load related records
- enforce permissions and rule-specific invariants
- perform coordinated writes, often in a transaction
- create notifications and audit logs
- update counters or timestamps
- recalculate trust where needed

`createTopic()` is a good example because it:
- validates content
- enforces category posting and tag rules
- generates a unique slug
- creates a topic
- creates the first post
- increments user counters
- updates category metadata
- may create a review flag for a first post
- recalculates trust
- writes an audit log

### Notification Logic
Notification creation is embedded in forum events rather than pushed into a separate event system.

Important detail:
- `dedupeKey` is used for some notification types to avoid repeated records for the same logical event.

### Trust Logic
Trust is partially derived from counters stored on the user record. That means write correctness matters beyond the immediate feature.

## How It Connects To Other Files
Inbound relationships:
- page components call read helpers
- server actions call write helpers
- API routes call both kinds of helpers
- tests exercise many of these functions directly

Outbound relationships:
- depends on `auth.ts` types, `permissions.ts`, `validators.ts`, `audit.ts`, `db.ts`, `bootstrap.ts`, and `markdown.tsx` mention extraction
- depends heavily on the schema's meaning and denormalized counters

## Important Design Choices
- One large service file for core forum behavior
  - Easy to find the center of the app.
  - Can become cognitively heavy over time.
- Read models shaped inside the service
  - Keeps pages simpler.
  - Couples service logic somewhat to UI needs.
- Side effects kept close to the write path
  - Easier to preserve invariants.
  - Harder to isolate if the file keeps growing.
- Recalculated trust instead of only direct trust assignment
  - Safer conceptually.
  - Means more write paths must stay counter-correct.

## Things A Junior Dev Should Notice
- This file mixes "business correctness" and "page convenience." That is normal in a monolith, but it is a place to be disciplined.
- Some operations that look like toggles actually update multiple entities.
- Visibility filtering is subtle. For example, topic reads treat moderators and normal users differently.
- It is easy to break trust rules accidentally by forgetting a counter update in a new feature.

## Code Review Lens
Focus on:
- whether every write path updates all required related records
- whether permissions are enforced in the service, not just at the UI
- whether read queries respect visibility and moderation state
- whether transactions are used where partial success would be dangerous
- whether notification and audit side effects are correct and dedupe-safe

Easy-to-miss risks:
- duplicate notifications
- counters drifting from source-of-truth rows
- hidden/deleted/staff-only states being filtered inconsistently
- read-side side effects being triggered in unexpected contexts

## Common Change Scenarios
- Add a new topic/post side effect
  - Also inspect notifications, audits, tests, and any counters touched by the action.
- Add a new visibility rule
  - Also inspect category, topic, tag, and search read paths.
- Add a new reaction type or bookmark type
  - Also inspect schema enums, uniqueness constraints, UI affordances, and tests.
- Change trust-level promotion rules
  - Also inspect bootstrap defaults, seed data, and tests that rely on current thresholds.

## Suggested Exercises
- Trace `createTopic()` and list every table it may write to.
- Find one read helper that has side effects and explain why that is risky.
- Identify one place where a transaction is present and one place where it is absent. Decide whether that seems intentional.
- Propose a refactor boundary inside this file without changing behavior.

## Observed Facts vs Inference
Observed from code:
- This file owns most core forum flows.
- Trust recalculation, notifications, audits, and counter maintenance are deeply tied to forum writes.
- Several read helpers also shape data for specific UI surfaces.

Inference / likely intent:
- The team intentionally concentrated the heart of the product in one service module to keep the rest of the codebase navigable, even at the cost of file size.
