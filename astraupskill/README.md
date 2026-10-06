# e17 reply-parent integrity

e17 is a Discourse-style forum: Next.js 16 App Router (server actions plus JSON route handlers), Prisma 7 over SQLite via `@prisma/adapter-better-sqlite3`, Zod validation, and a trust-level/permission model (see `package.json` and `prisma/schema.prisma`). Almost all business logic lives in one service module, [`src/lib/forum-core.ts`](../src/lib/forum-core.ts) (1,059 lines). Pages and routes are thin adapters over it.

This pack studies one function in that module, `createReply` (`src/lib/forum-core.ts:631-704`), and one bug fix inside it. A reply may carry an optional `parentPostId`. Before the fix the service copied that id straight into the new `Post` row without checking that the parent belonged to the same topic. The fix (lines 644-651) reads the parent first and throws on a missing or cross-topic parent before the write transaction opens.

## Who can reach the bug

The shipped topic page form (`src/app/t/[slug]/page.tsx:88-97`) never sends `parentPostId`: it posts only `topicId` and `content`. The field is reachable two ways:

- `POST /api/posts` (`src/app/api/posts/route.ts:6-14`) passes the raw JSON body to `createReply`.
- `createReplyAction` (`src/app/actions.ts:91-107`) reads `parentPostId` from `FormData`, so a crafted form post can set it.

So this is an API-surface integrity bug, not a UI bug. That matters for how you test it. A browser click-through would never exercise it.

## Reading order

1. [01-CODEBASE-MAP](01-CODEBASE-MAP.md): where the request enters, what `createReply` does line by line, and what runs after the transaction.
2. [02-CONCEPTS](02-CONCEPTS.md): existence versus membership, layered validation, and what the guard does not protect.
3. [03-WORKED-CHANGE](03-WORKED-CHANGE.md): the before/after diff and why each line is shaped the way it is.
4. [04-TESTING-AND-DEBUGGING](04-TESTING-AND-DEBUGGING.md): how the dependency-free harness loads real TypeScript and what each of the five cases proves.
5. [05-PRACTICE](05-PRACTICE.md): six exercises, easy to hard, each with a runnable Check.
6. [06-SOLUTIONS-AND-REVIEW](06-SOLUTIONS-AND-REVIEW.md): answers, plus review findings elsewhere in the reply path.
7. [07-TRACE-LAB](07-TRACE-LAB.md): a worksheet tracing each input through every database call.
8. [VERIFICATION](VERIFICATION.md): what was executed, and what was not.

## Run it

From the repo root, with Node 22.16 or newer and no `npm install`:

```bash
node --experimental-vm-modules --test tests/reply-parent-boundary.test.mjs
```

Expected tail: `# tests 5`, `# pass 5`, `# fail 0`. Node prints an `ExperimentalWarning` about VM modules. That warning is expected.

The project's own suite, `src/test/forum.test.ts`, is a Vitest integration suite against a real SQLite file (`test.db`). It needs `npm install` and the generated Prisma client (`src/generated/prisma`, which is gitignored and not in the clone). This pack does not depend on it.

## The transferable lesson

Validating that an id exists is different from validating that it is related to the resource you are writing under. The same check applies to comments on articles, tasks in projects, line items in carts, and any foreign key the client is allowed to choose.
