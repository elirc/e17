# Verification

Changed source is [`src/lib/forum-core.ts`](../src/lib/forum-core.ts), with exact snapshot [`snapshots/forum-core.ts.original.txt`](snapshots/forum-core.ts.original.txt). Added [`tests/reply-parent-boundary.test.mjs`](../tests/reply-parent-boundary.test.mjs) and the copied TypeScript loader. The initial two-case run is preserved; the accepted expanded run is described below.

The harness executes actual service source with Prisma/helper doubles. It proves missing and cross-topic parents reject before transaction. It does not run Next.js, native Prisma, notifications, audit, or database concurrency.

The accepted root suite uses label crud-b04-astra-runtime and executes five cases with Node's built-in test runner and experimental VM modules. Its command is `node --experimental-vm-modules --test tests/reply-parent-boundary.test.mjs` from the project root. It loads the production forum module directly through the local TypeScript loader. Internal notification/trust paths run with data adapters in positive cases; no notification is actually sent and audit persistence is substituted. Local Next.js guides were unavailable after dependency cleanup, and no Next.js route or API behavior was changed. Database foreign-key enforcement, rollback, concurrent parent changes and browser form behavior remain unexecuted.

## Astra execution evidence

The captured focused production-source suite executed 5 tests: all passed, zero failed and zero skipped. Read the [captured output](evidence/crud-b04-astra-runtime.log) and [exact command and limits](evidence/results.json). Earlier check records remain preserved in the workspace.
