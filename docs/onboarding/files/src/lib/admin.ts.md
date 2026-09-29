# `src/lib/admin.ts`

## What This File Is For
This file contains admin-oriented service logic.

It is a service module for dashboard data and administrative creation of categories and tags.

## Why This File Matters
It shows how the application creates "staff-facing aggregated read models" without putting that logic directly into page components.

Broader concepts it teaches:
- admin read aggregation
- privileged write paths
- how light admin services differ from core domain services

## Key Exports / Main Units
- `getAdminDashboard()`
  - Returns counts, settings, recent users, audit logs, categories, tags, and recent moderation actions.
- `createCategory()`
  - Validates and creates a category, then writes an audit log.
- `createTag()`
  - Validates and creates a tag, then writes an audit log.

## How It Works
The file is comparatively straightforward.

### Dashboard Read
`getAdminDashboard()`:
- rejects non-staff users
- runs several queries in parallel with `Promise.all`
- returns a single object already shaped for the admin page

This is a good example of a service-layer aggregation read.

### Category And Tag Creation
Both write functions:
- check elevated access
- validate raw input with Zod
- normalize slugs
- create the row
- write an audit log

Compared with `forum-core.ts`, the write flows here are simpler because they touch fewer related tables.

## How It Connects To Other Files
Inbound relationships:
- admin page
- server actions for admin forms
- admin API routes

Outbound relationships:
- depends on `permissions.ts` staff helper
- depends on validators and audit logging
- reads/writes models defined in the Prisma schema

## Important Design Choices
- Aggregate dashboard data in the service instead of the page
  - Keeps page rendering simpler.
  - Makes the data shape explicit and reusable.
- Treat admin content creation as audited operations
  - Good security hygiene.

## Things A Junior Dev Should Notice
- Admin code is not only "UI for staff." It is a privileged domain boundary.
- The tag-creation permission here is slightly different from the generic user-facing tag gate because staff can bypass some normal trust restrictions.
- Simple service files are still worth studying because they show what "thin but correct" looks like.

## Code Review Lens
Focus on:
- staff-only protection
- whether aggregation queries expose more data than necessary
- whether new admin writes are audited
- whether slug normalization is consistent with the rest of the app

Easy-to-miss risks:
- an admin-only helper getting reused in a non-admin context
- missing audit coverage on privileged mutations

## Common Change Scenarios
- Add a new admin report card
  - Also inspect dashboard UI and query performance.
- Add editable site settings
  - Also inspect bootstrap defaults, permission rules, and audit logging.
- Expand category or tag metadata
  - Also inspect validators, page read models, and APIs.

## Suggested Exercises
- Explain why dashboard data is assembled in one service call rather than queried directly in the page.
- Identify which fields in the dashboard response are likely for display only versus deeper workflows.
- Propose one additional admin report and list the files you would inspect before adding it.

## Observed Facts vs Inference
Observed from code:
- This file reads multiple administrative summaries in parallel.
- Category and tag creation both produce audit records.

Inference / likely intent:
- The team wants staff pages to stay fairly declarative while keeping privilege-sensitive rules in the service layer.
