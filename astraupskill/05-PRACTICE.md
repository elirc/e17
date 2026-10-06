# Practice

All exercises run from the repo root with no `npm install`. Put new tests in `tests/practice-*.test.mjs` and run each with:

```bash
node --experimental-vm-modules --test tests/practice-<name>.test.mjs
```

Delete them, or keep them on a branch, when you are done.

## Shared stub block

Exercises 3-5 load `forum-core.ts` the same way the existing test does. Copy this block to the top of each practice file, then adjust the `prisma` double per exercise:

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadTypeScript } from './helpers/load-typescript.mjs';

const parse = (v) => v;
const enums = { AuditEntityType: { POST: 'POST' }, BookmarkTargetType: {}, FlagTargetType: {},
  NotificationType: { REPLY: 'REPLY', MENTION: 'MENTION' }, SubscriptionLevel: { WATCHING: 'WATCHING' },
  SubscriptionTargetType: { TOPIC: 'TOPIC' }, TopicState: { OPEN: 'OPEN' } };
const load = (prisma, mentions = []) => loadTypeScript('src/lib/forum-core.ts', { root: path.resolve('.'), stubs: {
  '@/generated/prisma/enums': enums, '@/generated/prisma/client': {}, '@/lib/auth': {},
  '@/lib/audit': { writeAuditLog: async () => {} }, '@/lib/bootstrap': { ensureForumBootstrapped: async () => {} },
  '@/lib/db': { prisma },
  '@/lib/permissions': { canPostInCategory: () => true, canViewCategory: () => true, canModerateCategory: () => false },
  '@/lib/markdown': { extractMentions: () => mentions },
  '@/lib/validators': { createPostSchema: { parse }, createTopicSchema: { parse }, editPostSchema: { parse }, flagSchema: { parse }, notificationPreferenceSchema: { parse } },
  '@/lib/utils': { slugify: (x) => x, uniqueSlug: (x) => x } } });
```

---

## Exercise 1: Predict, then run (easy)

**Goal.** For each input, write down three things before running anything: which reads happen, whether a transaction opens, and the outcome.

- no parent
- same-topic parent
- cross-topic parent
- missing parent
- closed topic with a parent
- parent lookup throws

**Hint.** Read `src/lib/forum-core.ts:631-651` top to bottom. `notifyPostParticipants` reads the parent again (line 227).

**Check.** `node --experimental-vm-modules --test tests/reply-parent-boundary.test.mjs` prints `# pass 5`. Compare your predictions with the table in [07-TRACE-LAB](07-TRACE-LAB.md).

## Exercise 2: Break the guard on purpose (easy)

**Goal.** Change line 650 to compare `parent.topicId !== user.id` instead of `topic.id`. Predict which of the five tests fails and why. Then restore the line.

**Hint.** In the harness, `user.id` is `'u1'` and the same-topic parent has `topicId: 'topic-a'`.

**Check.** Exactly one test fails: `same-topic and top-level replies preserve payload, counters and result`. It rejects with `Parent post belongs to another topic.` The cross-topic test still passes, because `'topic-b' !== 'u1'` is also true. That is why negative-only tests are weak. After restoring, `git diff src/` is empty and the suite shows `# pass 5`.

## Exercise 3: Trust levels are not a ladder (medium)

**Goal.** `deriveTrustLevel` (`forum-core.ts:88-120`) is exported and pure apart from `Date.now()`. Show two things:

- it can award level 2 to a user who does not qualify for level 1
- it reorders the caller's array

**Hint.** The `reduce` keeps the *last* qualifying level and never requires the previous one. `levels.sort(...)` sorts in place.

```js
test('deriveTrustLevel skips rungs and mutates input', async () => {
  const mod = await load({});
  const z = { minDaysOnSite: 0, minPostsRead: 0, minLikesReceived: 0, minLikesGiven: 0, minTopicsCreated: 0, minPostsCreated: 0 };
  const levels = [{ ...z, level: 2, minPostsCreated: 1 }, { ...z, level: 1, minLikesGiven: 5 }, { ...z, level: 0 }];
  const stats = { createdAt: new Date(), postsReadCount: 0, likesReceivedCount: 0, likesGivenCount: 0, topicsCreatedCount: 0, postsCreatedCount: 3 };
  assert.equal(mod.deriveTrustLevel(levels, stats), 2);
  assert.deepEqual(levels.map((l) => l.level), [0, 1, 2]);
});
```

**Check.** The test passes against the current code. Then answer in writing: do the default levels upserted by `src/lib/bootstrap.ts:6-56` make this reachable? Compare each level's thresholds with the previous level's. Also note whether anything in `src/` other than bootstrap writes `trustLevel` rows (`grep -rn "trustLevel\." src`).

## Exercise 4: A mention can be downgraded to a "watched topic" notice (medium)

**Goal.** In `notifyPostParticipants`, `recipients` is a `Map` keyed by user id (`forum-core.ts:210-213`). Topic author, parent author, mentions, and watchers are added in that order (lines 215-293), and each `set` overwrites the previous entry. Prove that a user who is both mentioned and watching the topic receives only the watcher notification.

**Hint.** You need these doubles:

- `topic.findUniqueOrThrow` returning `{ id: 't1', state: 'OPEN', title: 'Hello', slug: 'hello', category: {}, authorId: 'author', author: { preferences: null } }`
- `user.findMany` returning `[{ id: 'bob', username: 'bob', preferences: null }]`
- `subscription.findMany` returning `[{ userId: 'bob' }]`
- `notification.findFirst` returning `null`, and `notification.create` pushing `data` into an array
- `user.findUniqueOrThrow` and `trustLevel.findMany` for the trust recalculation
- a `$transaction` whose `tx.post.create` returns `{ id: 'p-new' }`

Call `load(prisma, ['bob'])`, then `createReply({ id: 'actor', username: 'actor', trustLevelLevel: 1 }, { topicId: 't1', content: 'hi @bob' })`.

**Check.** Exactly one notification has `userId === 'bob'`. Its `type` is `'REPLY'` and its title matches `/Watched topic/`, not `'MENTION'`. Then decide whether that is a bug, and write the one-line fix you would propose. See 06 for a reviewed answer.

## Exercise 5: The empty-string parent (medium)

**Goal.** The real schema `parentPostId: z.string().optional()` (`src/lib/validators.ts:29`) accepts `""`. Show that `""` skips the guard and reaches the transaction payload.

**Hint.** Count calls to `prisma.post.findUnique`, and capture `data` in `tx.post.create`. Let `tx.post.findFirst` return `null`.

**Check.** After `createReply({ id: 'u1' }, { topicId: 'topic-a', parentPostId: '', content: 'hello' })`:

- the parent-read count is `0`
- the captured payload has `parentPostId: ''` and `position: 1`

Then propose the smallest schema change that turns this into a validation error. One option is `z.string().min(1).optional()`. Explain why the server-action path never hits this case (`src/app/actions.ts:97`).

## Exercise 6: Every API failure is a 400 (hard)

**Goal.** `fail(error, status = 400)` (`src/lib/api.ts:9-12`) is what `POST /api/posts` uses for *all* errors. Demonstrate that an unauthenticated request gets 400, not 401. Then design a fix that keeps domain messages but maps auth errors to 401 and unknown errors to 500 with a generic message.

**Hint.** Load `src/lib/api.ts` with two stubs:

- `'next/server': { NextResponse: { json: (body, init) => ({ body, status: init?.status ?? 200 }) } }`
- `'@/lib/auth': { getCurrentUser: async () => null, publicUser: (x) => x }`

**Check.**
- `await assert.rejects(api.requireApiUser(), /Authentication required/)` passes.
- `api.fail(new Error('Authentication required.')).status === 400` passes against the current code.

Your design write-up must say where a typed error such as `class DomainError extends Error` would be thrown (`forum-core.ts:639`, `649`, `650`) and how `fail` would branch on it. Do not change `src/` for this exercise.

## Exercise 7: Position allocation under concurrency (hard, design)

**Goal.** The transaction reads the max `position` and writes `max + 1` (`forum-core.ts:654-666`). Explain whether two simultaneous replies to one topic can receive the same position. Propose two fixes and their trade-offs.

**Hint.** What does the schema say about `(topicId, position)`? What does SQLite's write lock do with two interactive transactions?

**Check.** `grep -n "topicId, position" prisma/schema.prisma` shows `@@index([topicId, position])` at line 444, a non-unique index. Your answer must name it. Your two fixes should be:

1. `@@unique([topicId, position])` plus a retry on unique violation
2. a per-topic counter column incremented in the same transaction

For each, say what breaks for existing data.
