# Map

## Where a reply enters

| Entry | File | What it does before calling the service |
|---|---|---|
| Server action | `src/app/actions.ts:91-107` | `requireUser()`, reads `topicId`, `content`, `parentPostId` from `FormData` via `getString` (`actions.ts:31-33`, which turns a missing key into `""`), then maps `""` to `undefined`. |
| JSON API | `src/app/api/posts/route.ts:6-14` | `requireApiUser()` (`src/lib/api.ts:14-20`), then passes `await request.json()` unchanged. Any thrown error goes to `fail()` (`src/lib/api.ts:9-12`). |

After `createReply` returns, the server action does one more query (`actions.ts:100-103`) to find the topic slug, calls `revalidatePath`, and redirects to `/t/<slug>#post-<id>`. Nothing after a successful return can undo the post.

## `createReply` line by line (`src/lib/forum-core.ts:631-704`)

| Lines | Step | Reads/writes |
|---|---|---|
| 632 | `createPostSchema.parse(rawInput)`. Schema at `src/lib/validators.ts:26-30`: `topicId` non-empty, `content` 2-20000 chars, `parentPostId` optional string. | none |
| 633-636 | `prisma.topic.findUniqueOrThrow` with `include: { category: true }` | read topic |
| 638-640 | Reject if `topic.state !== TopicState.OPEN` | none |
| 642 | `enforcePostingRules` (`forum-core.ts:333-352`): `canPostInCategory` (suspended, silenced, visibility, `minTrustLevelToPost`), then the new-user link limit from `siteSetting` | read settings |
| 644-651 | **The fix.** If `parentPostId` is set, `prisma.post.findUnique({ where: { id }, select: { topicId: true } })`. Null throws `Parent post not found.`. A different `topicId` throws `Parent post belongs to another topic.` | read parent |
| 653-683 | `prisma.$transaction`: find the last post by `position` desc, create the post at `position + 1`, increment `topic.replyCount` and set `lastPostedAt`, increment `user.postsCreatedCount` | 1 read, 3 writes |
| 686-692 | `notifyPostParticipants` (`forum-core.ts:194-308`) | several reads, notification writes |
| 694 | `recalculateTrustLevel(user.id)` (`forum-core.ts:122-163`) | reads, maybe a second transaction |
| 695-701 | `writeAuditLog` | write |
| 703 | `return created` | |

## The schema does not enforce the invariant

`prisma/schema.prisma:413-446` defines `Post` with two independent relations:

- `topic` via `topicId` (line 432, `onDelete: Cascade`)
- `parentPost` via `parentPostId`, a self-relation named `"PostReplies"` (line 434)

Each foreign key proves only that its target row exists. Nothing compares `parentPost.topicId` with `topicId`. A composite key could do that, for example `(parentPostId, topicId)` referencing `(id, topicId)`. That would need an extra unique constraint on `Post`, and this schema does not have one. So the service is the only place the rule can live.

There is also no uniqueness on position. Line 444 is `@@index([topicId, position])`, a plain index, not `@@unique`. Section 6 comes back to this.

## Why a cross-topic parent was harmful

Two readers consume `parentPostId` after creation:

1. **Notifications.** `notifyPostParticipants` reloads the parent with its author (`forum-core.ts:226-234`) and notifies that author with the title `Someone replied to your post in ${topic.title}` (lines 236-246). With a foreign parent, the author of a post in topic B was told about activity in topic A. Topic A could be in a category that author cannot see.
2. **Rendering.** `getTopicPage` includes `parentPost: { include: { author: true } }` (`forum-core.ts:477-479`). `PostCard` then renders "Replying to <parent author>" (`src/components/forum/post-card.tsx:72-76`). A foreign parent from a `PRIVATE` category would leak that author's name into the reply's topic page.

## Boundary of this pack

The focused harness calls `createReply` directly, with Prisma and helper doubles. It does not execute:

- route parsing or authentication
- real SQL
- the Next.js `redirect` and `revalidatePath` calls
- the HTTP error translation in `fail()`

Post-transaction steps (notifications, trust, audit) run against doubles in the success cases. They are sequential `await`s *outside* the transaction. If the audit write throws, the post and its counters are already committed. A later failure is therefore not evidence that the transaction rolled back.
