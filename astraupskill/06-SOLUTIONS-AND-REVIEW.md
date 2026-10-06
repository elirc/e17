# Solutions and review

## Exercise answers

**1. Predict, then run.**

| Input | Outcome |
|---|---|
| No parent | Topic read, settings read, transaction (`last, create, topic-counter, user-counter`), then the notifier with no parent read. |
| Same-topic parent | Same as above, plus two parent reads: the guard at `forum-core.ts:645` and the notifier at line 227. |
| Cross-topic parent | Rejects with `Parent post belongs to another topic.` after one parent read. No transaction. |
| Missing parent | Rejects with `Parent post not found.` after one parent read. No transaction. |
| Closed topic | Rejects with `This topic is not open for new replies.` at line 639. Posting rules and the parent are never reached. |
| Lookup throws | The original error object propagates. No transaction. |

**2. Break the guard.** Only test 3 fails. Its same-topic run hits the bad comparison (`'topic-a' !== 'u1'`) and throws. Tests 1 and 2 still pass because they only check that *some* rejection happens. This was confirmed by applying the change to a scratch copy of `src/` and running the suite: 4 pass, 1 fail. The lesson is that every guard needs at least one positive test that must get through it.

**3. Trust levels.** The test passes. `reduce` (`forum-core.ts:107-119`) returns the highest level whose own thresholds are met, regardless of lower levels. The default levels in `src/lib/bootstrap.ts:6-56` are monotonic: each threshold is at least as high as the level below. So with defaults, meeting level N implies meeting every level below it, and the skip is unreachable. It becomes reachable only if someone edits `TrustLevel` rows non-monotonically. Today, only the bootstrap `upsert` (`bootstrap.ts:161`) writes them. The in-place `sort` is harmless for the current caller, which already orders by `level: "asc"` (line 126). It is still a side effect on an argument and worth a `[...levels].sort(...)`.

**4. Mention downgraded.** Confirmed: bob gets one `REPLY` titled `Watched topic updated: Hello`. Watchers are added last (lines 275-293) with an unconditional `recipients.set`. Whether that is a bug is a product call. A mention is more specific than a watch, so most forums keep the mention. The minimal fix is `if (!recipients.has(watcher.userId))` before the watcher `set`. Note the same overwrite order also lets a parent-author notice replace the topic-author notice (lines 241 and 219). That one is arguably correct, because "replied to your post" is the more specific message.

**5. Empty-string parent.** Zero guard reads; the payload carries `parentPostId: ''` and `position: 1`. `z.string().min(1).optional()` closes it at the schema layer. The form path is safe because `getString(formData, "parentPostId") || undefined` (`actions.ts:97`) maps `""` to `undefined`.

**6. Status mapping.** Both assertions pass: `fail` defaults every error to 400. Three practical consequences:

- An expired session looks like a validation error to API clients, which may then retry with the same body.
- `findUniqueOrThrow` on an unknown `topicId` (line 633) returns 400 with Prisma's own message text.
- Unexpected errors leak their `.message` to the client.

A reviewed design: throw a `DomainError` at lines 639, 649 and 650 (and in `enforcePostingRules`), throw an `AuthError` in `requireApiUser`, and branch in `fail`: `AuthError` -> 401, `DomainError` -> 400 or 409, anything else -> 500 with a fixed message, logged server-side.

**7. Positions.** `@@index([topicId, position])` (`schema.prisma:444`) is not unique, so nothing in the database rejects a duplicate position. Fix (a): `@@unique([topicId, position])` plus a retry on unique violation. It needs a migration that first proves there are no existing duplicates. Fix (b): a `nextPosition` counter on `Topic`, incremented in the same transaction. That removes the read-max query, but every reply now writes the topic row, which this transaction already does for `replyCount` (lines 670-676). Whether SQLite's single-writer lock actually serialises two interactive transactions here was not tested; do not assume it without a test.

## Review of the fix itself

**Approve, with notes.**

- The comparison is exact (`parent.topicId !== topic.id`, line 650). It sits before `$transaction` (line 653), so rejected replies have no write side effects. Tests 1, 2 and 5 assert `transactions === 0`.
- `select: { topicId: true }` (line 647) avoids loading foreign content on the rejection path.
- The positive test (test 3) pins the full create payload, the counter order and the returned object. A regression in the untouched transaction would be caught.
- Note: the two error messages let an API caller probe whether a post id exists. That is acceptable here, because post ids already appear in topic-page anchors (`#post-<id>`, `actions.ts:106`).
- Note: the guard ignores `hiddenAt`, `deletedAt` and `staffOnlyAt` on the parent. Fine for this change; file a separate policy question.
- Note: this is check-then-act outside the transaction (02-CONCEPTS, section 4). Acceptable while no feature moves posts between topics.

## What a senior reviewer would raise next (outside this diff)

1. `fail()` status mapping (Exercise 6). This is the highest-value follow-up, because it affects every API route that uses `fail`.
2. Side effects after commit with no retry (`forum-core.ts:686-701`). If `writeAuditLog` throws, `POST /api/posts` returns 400 for a post that *was* created. The client may then post a duplicate.
3. The notification overwrite order (Exercise 4).
4. `editPost` (`forum-core.ts:706-748`) allows the author or a category moderator to edit, but does not check `topic.state`, so authors can still edit posts in a closed topic. That may be intended; ask before changing it.

Do not claim this pack verifies notification delivery, SQL constraints, or HTTP behaviour. It verifies service-level ordering and payloads against doubles.
