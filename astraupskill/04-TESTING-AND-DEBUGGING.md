# Testing and debugging

## How the harness loads real TypeScript without installing anything

`tests/helpers/load-typescript.mjs` (56 lines) is a tiny module loader built on Node built-ins:

- `stripTypeScriptTypes` from `node:module` (imported at line 6, used at line 38) erases type annotations from the real `.ts` file. The source bytes are otherwise untouched.
- `vm.SourceTextModule` (line 39) evaluates the result as an ES module in a fresh context. This is why the run needs `--experimental-vm-modules`.
- The `linker` (lines 44-50) resolves each `import`:
  - specifiers in the `stubs` map get a synthetic module
  - `@/...` resolves to real files under `src/`
  - any other bare import throws `Unstubbed external dependency`

That last rule is the important design choice. If `forum-core.ts` gains a new import, the test fails loudly instead of silently loading something real.

`tests/reply-parent-boundary.test.mjs` stubs ten specifiers (lines 18-20). `@/lib/db` is replaced with a hand-written `prisma` object (lines 9-15). Its `$transaction` simply counts calls and invokes the callback with a fake `tx` (line 8). Every fake method pushes a label into `state.calls`. Most tests then assert on that call log.

## What each case proves

| # | Test (line) | Input | Asserts |
|---|---|---|---|
| 1 | cross-topic (21) | parent `{ topicId: 'topic-b' }` | rejects `/another topic/`; `transactions === 0` |
| 2 | missing (22) | parent `null` | rejects `/not found/`; `transactions === 0` |
| 3 | same-topic and top-level (24-34) | `parentPostId` `'parent-a'` then `undefined` | returns `created`; one transaction; exact create payload at position 4; call order `last, create, topic-counter, user-counter`; parent reads `2` or `0` |
| 4 | closed topic (35-39) | `state.closed = true` | rejects `/not open/`; no transaction; `state.calls` is empty, so no parent read happened |
| 5 | lookup failure (40-44) | `findUnique` throws | the *same* `Error` object propagates (`e => e === error`); no transaction |

Case 5 is the subtle one. It proves the service does not wrap or swallow infrastructure errors. An operational failure stays distinguishable from the domain error "Parent post not found.".

## Reading failures

- **`transactions` is 1 in case 1 or 2.** The guard was moved below `$transaction`, or into it after the create.
- **Wrong error message in case 1.** Check branch order. If `!parent` is tested after the topic comparison, `null.topicId` throws a `TypeError` instead.
- **Case 3 parent-read count is 1 instead of 2.** Someone reused the guard's parent in `notifyPostParticipants`. That is fine if intended; update the expectation.
- **Case 3 payload mismatch with `parentPostId` present for the top-level run.** `undefined` keys are dropped by `JSON.parse(JSON.stringify(...))` (line 30). A non-undefined default such as `null` or `""` would show up here.
- **`Unstubbed external dependency: X`.** The module gained an import. Add an explicit stub. Do not loosen the linker.
- **`Cannot resolve test source`.** You ran from the wrong directory. The test uses `path.resolve('.')` as root (line 18), so run it from the repo root.

## Limits

The harness replaces Zod (`createPostSchema.parse` is the identity function), permissions, enums and Prisma. So it does **not** prove:

- schema validation (for example that `content` must be at least 2 characters)
- the real `canPostInCategory` logic
- SQL behaviour, foreign keys, or rollback
- concurrency
- HTTP status mapping

`src/test/forum.test.ts` covers some of this against a real SQLite file. For example, `supports topic and post lifecycle operations` at line 211 calls the real `createReply` at line 232. That suite needs `npm install` and `prisma generate` and was not run for this pack.

## A debugging habit worth copying

When a valid reply fails in production with "Parent post belongs to another topic.", do not start in the guard. Log `input.parentPostId` and `topic.id` at line 644, then ask where the client got that parent id. A wrong id usually comes from a stale page or a copy-pasted API body.
