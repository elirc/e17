# Trace lab

Trace each input through `createReply` (`src/lib/forum-core.ts:631-704`) and write down every database call in order. Fill in the worksheet *before* you look at the answer key. Then run the focused suite to confirm the rows it covers.

## Worksheet

Use the call labels that `tests/reply-parent-boundary.test.mjs` records: `parent` for `post.findUnique`, `last`, `create`, `topic-counter`, `user-counter`.

| Input | First divergence (line) | Transaction? | Parent reads | Thrown message / result |
|---|---|---|---|---|
| No parent | | | | |
| Same-topic parent | | | | |
| Cross-topic parent | | | | |
| Missing parent | | | | |
| Closed topic, with parent | | | | |
| Parent lookup throws | | | | |
| `parentPostId: ""` (JSON API) | | | | |

## Answer key

| Input | First divergence (line) | Transaction? | Parent reads | Thrown message / result |
|---|---|---|---|---|
| No parent | 644 (guard skipped) | Yes: `last, create, topic-counter, user-counter` | 0 | returns created post |
| Same-topic parent | 650 (comparison false) | Yes, same order | 2 (guard line 645, notifier line 227) | returns created post |
| Cross-topic parent | 650 | No | 1 | `Parent post belongs to another topic.` |
| Missing parent | 649 | No | 1 | `Parent post not found.` |
| Closed topic, with parent | 638 | No | 0 | `This topic is not open for new replies.` |
| Parent lookup throws | 645 | No | 1 (threw) | the original `Error` object, unchanged |
| `parentPostId: ""` | 644 (`""` is falsy) | Yes; payload carries `parentPostId: ""` | 0 | depends on DB foreign-key enforcement (not executed) |

The first six rows are covered by the five focused tests. The last row is Exercise 5 in [05-PRACTICE](05-PRACTICE.md).

## Trace the success path past the transaction

For a same-topic reply by `u1` in topic A, whose author is `u2`, with parent P by `u3`, continue the trace:

1. `notifyPostParticipants` (line 686) loads the topic with its author's preferences (line 201).
2. It adds `u2` as a `REPLY` recipient (line 219), unless `u2` is the actor or has `notifyOnReply === false`.
3. It reloads P with its author (line 227) and adds `u3` (line 241).
4. It adds mentions (lines 249-273), then watchers (lines 275-293). Each `Map.set` overwrites earlier entries for the same user id.
5. It calls `createNotification` per recipient (lines 295-306). Each call has a `dedupeKey` of `${type}:${postId}:${userId}`, so a retry of the notifier for the same post does not duplicate rows (lines 176-187).
6. `recalculateTrustLevel(u1)` (line 694) may open a *second* transaction to change the trust level (lines 142-160).
7. `writeAuditLog` (line 695).

Question: if step 7 throws, what does each caller see?

- `POST /api/posts`: `fail()` returns 400 with the audit error's message, though the post exists.
- The server action: the error propagates to Next.js before `redirect`, so the user sees an error page for a post that exists.

## Separate an operational error from a domain error

Row 6 and row 4 both stop before the transaction, but they mean different things:

- "lookup threw" is infrastructure (database unavailable). It is retryable, and the client did nothing wrong.
- "not found" is the client's mistake. Retrying the same body will fail again.

The service keeps them distinct; test 5 asserts identity, not just a regex. The HTTP layer then collapses both into a 400 (`src/lib/api.ts:9-12`). Write down which status each should get, and where the translation should live. Exercise 6 asks you to design it.
