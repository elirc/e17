# `src/lib/db.ts`

## What This File Is For
This file creates and exports the shared Prisma database client.

It is an infrastructure adapter. Its job is not to implement business rules. Its job is to give the rest of the application a stable way to talk to SQLite.

## Why This File Matters
It looks small, but it sits at a major runtime boundary.

Broader concepts it teaches:
- singleton client management in a Next.js app
- adapter configuration for Prisma 7 with SQLite
- the difference between application logic and infrastructure setup

## Key Exports / Main Units
- `prisma`
  - The shared Prisma client used by the service layer.
- `resolveSqliteUrl()`
  - Normalizes the configured database URL into a filesystem path or `:memory:`.
- `adapter`
  - The Prisma Better SQLite adapter instance.

## How It Works
The file does three main things.

### Normalize The Database URL
`resolveSqliteUrl()` ensures the code is dealing with the SQLite format it expects.

Observed from code:
- `:memory:` is allowed.
- non-`file:` URLs are rejected.
- file URLs are resolved relative to the current working directory.

This is defensive infrastructure code. It prevents subtle misconfiguration from becoming stranger runtime behavior later.

### Build The SQLite Adapter
Prisma here is not using its default engine configuration. It is explicitly given a `PrismaBetterSqlite3` adapter.

That matters because other parts of the app can ignore this complexity and just use `prisma`.

### Reuse The Client In Development
The file stores the client on `globalThis` in non-production environments.

This is a common Next.js pattern used to avoid creating too many clients during module reloads in development.

## How It Connects To Other Files
Inbound relationships:
- Nearly every service file imports `prisma` from here.
- Seed and tests also rely on it.

Outbound relationships:
- Depends on generated Prisma types in `src/generated/prisma/client`.
- Depends on environment configuration for `DATABASE_URL`.

## Important Design Choices
- Centralized database client creation
  - Avoids adapter duplication and makes changes to persistence setup local.
- Explicit URL normalization
  - Simpler to debug than letting misconfiguration surface later.
- Development-time singleton reuse
  - Improves developer experience in a hot-reloading environment.

## Things A Junior Dev Should Notice
- This file is intentionally boring. That is a good sign for infrastructure code.
- Small infrastructure files often matter more than their size suggests because everything depends on them.
- If you change how the client is constructed, you should assume every service can be affected.

## Code Review Lens
Focus on:
- connection lifecycle correctness
- environment assumptions
- whether changes preserve test and local-dev behavior
- whether the exported client remains a singleton where expected

Easy-to-miss risks:
- breaking test setup by changing path resolution
- creating multiple Prisma clients accidentally
- changing adapter behavior in a way that only fails outside development

## Common Change Scenarios
- Move from SQLite to another database
  - Also inspect Prisma schema, local scripts, tests, and seed flows.
- Change how test databases are configured
  - Also inspect `src/test/forum.test.ts` and reset scripts.
- Add logging or tracing to database access
  - Also inspect performance impact and sensitive data exposure.

## Suggested Exercises
- Explain why this file uses `globalThis` only outside production.
- Trace how `DATABASE_URL=file:./dev.db` becomes an actual filesystem path.
- List three parts of the app that would fail if `prisma` were misconfigured.

## Observed Facts vs Inference
Observed from code:
- Prisma uses `@prisma/adapter-better-sqlite3`.
- The exported client is shared through a development singleton pattern.

Inference / likely intent:
- The team hit enough SQLite/Prisma runtime friction that they intentionally centralized the adapter details here to hide that complexity from the rest of the app.
