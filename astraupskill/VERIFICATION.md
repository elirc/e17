# Verification

## What changed in the code

- **Source:** [`src/lib/forum-core.ts`](../src/lib/forum-core.ts) gained the parent guard at lines 644-651.
- **Snapshot:** the pre-fix version is preserved in [`snapshots/forum-core.ts.original.txt`](snapshots/forum-core.ts.original.txt). `diff --strip-trailing-cr` against the current file shows only that 9-line insertion (re-checked 2026-10-06).
- **Tests added:** [`tests/reply-parent-boundary.test.mjs`](../tests/reply-parent-boundary.test.mjs) (five cases) and the loader [`tests/helpers/load-typescript.mjs`](../tests/helpers/load-typescript.mjs).

## Command

From the repo root, with no dependencies installed:

```bash
node --experimental-vm-modules --test tests/reply-parent-boundary.test.mjs
```

Result on a fresh clone, 2026-10-06, Node v22.16.0: `# tests 5`, `# pass 5`, `# fail 0`, `# skipped 0`.

The original September run is recorded in [`evidence/results.json`](evidence/results.json): 5 tests, exit code 0. Status note (2026-10-06): that JSON names a log file, `crud-b04-astra-runtime.log`, which was never committed to this repo. The JSON's `cwd` is a path on the authoring machine, not part of the repo. Treat the fresh run above as the current evidence.

## Practice exercises verified

These exercises from [05-PRACTICE](05-PRACTICE.md) were checked on 2026-10-06 against the current code, using scratch test files outside the repo with the same loader and stubs.

| Exercise | Verified result |
|---|---|
| 2 | Run against a scratch copy of `src/` with line 650 changed to `user.id`: 4 pass, 1 fail (`same-topic and top-level ...`). |
| 3 | `deriveTrustLevel` returns `2` for the non-monotonic levels, and the input array is reordered to `[0, 1, 2]`. |
| 4 | The only notification for `bob` has type `REPLY` and title `Watched topic updated: Hello`. |
| 5 | `parentPostId: ''` gives 0 parent reads; the payload has `parentPostId: ''` and `position: 1`. |
| 6 | `requireApiUser()` rejects with `Authentication required.`; `fail(...)` returns status 400. |

## What this proves

The real `createReply` source, with Prisma and helper doubles, enforces the following:

- **Ordering:** closed-topic check, then posting rules, then the parent guard, then the transaction.
- **Rejections:** missing and cross-topic parents throw before any transaction opens.
- **Success path:** valid replies keep their create payload, counter order and return value.
- **Infrastructure errors:** they propagate unchanged.

## What it does not prove

- Zod validation (stubbed as identity), or the real permission functions (stubbed to `true`).
- Native Prisma, SQLite foreign keys, rollback, or concurrent parent changes.
- Next.js server actions, `redirect`/`revalidatePath`, or HTTP status mapping. Exercise 6 shows `fail()` maps everything to 400; nothing was changed.
- Real notification delivery or audit persistence. The success cases run the notifier and trust code against doubles.

The Vitest integration suite `src/test/forum.test.ts` needs `npm install` and a generated Prisma client (`src/generated/prisma` is gitignored). It was not run.
