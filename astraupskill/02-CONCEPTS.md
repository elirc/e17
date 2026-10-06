# Concepts

## 1. Existence is not membership

A reply edge has two identities: the topic it is posted in, and the post it answers. A foreign key on `parentPostId` (`prisma/schema.prisma:434`) proves the parent row exists. It does not prove the parent is in the same topic. The fix at `src/lib/forum-core.ts:644-651` adds the missing relationship check:

```ts
if (input.parentPostId) {
  const parent = await prisma.post.findUnique({
    where: { id: input.parentPostId },
    select: { topicId: true },
  });
  if (!parent) throw new Error("Parent post not found.");
  if (parent.topicId !== topic.id) throw new Error("Parent post belongs to another topic.");
}
```

The same rule applies whenever a client may name a related id: a `tagId` on a topic, a `categoryId` on a moderation action, a `threadId` on a message. This file already applies it to tags: `validateTopicTags` (`forum-core.ts:310-331`) checks that each `tagId` is allowed in the category, not only that the tag exists.

## 2. Validation has layers, and each answers a different question

| Layer | Where | Question |
|---|---|---|
| Shape | `createPostSchema` (`src/lib/validators.ts:26-30`) | Are the fields present, typed and within length limits? |
| State | `topic.state !== TopicState.OPEN` (`forum-core.ts:638`) | Is the topic accepting replies? |
| Permission | `enforcePostingRules` -> `canPostInCategory` (`src/lib/permissions.ts:95-101`) | May this user post in this category right now? |
| Domain integrity | the parent guard (`forum-core.ts:644-651`) | Is the referenced parent part of this topic? |

None of these replaces another. The guard is not an authorization check. A user who may post in topic A still cannot attach to topic B's post, whoever they are.

## 3. Order matters: cheap and certain rejections first

The topic-state check runs before `enforcePostingRules`, which runs before the parent read. A closed topic therefore costs one query and never touches settings or the parent. Test 4 in `tests/reply-parent-boundary.test.mjs` asserts this: `state.calls` stays empty.

The parent read is placed before `$transaction`. A rejected reply never opens a write transaction, and test 1 and test 2 assert `state.transactions === 0`.

## 4. Check-then-act is not atomic

The parent read happens outside the transaction. Between the read and `tx.post.create`, another request could delete the parent. `Post.deletedAt` (`schema.prisma:427`) is a soft delete, so the row remains. Moving a post between topics is not implemented anywhere in `forum-core.ts`. The window exists, but nothing in the current code can exploit it. If a "move post" feature is ever added, the guard should move inside the transaction (`tx.post.findUnique`), or the schema should enforce membership with a composite key.

## 5. What the guard deliberately does not decide

`Post` has `hiddenAt`, `deletedAt` and `staffOnlyAt` (`schema.prisma:424-429`). The guard accepts a parent in any of these states. Whether you may reply to a hidden or staff-only post is a visibility policy question. `getTopicPage` already filters those posts for non-moderators (`forum-core.ts:494-497`). Changing what replies may point at needs a separately agreed rule and its own tests, not a quiet extra condition in this guard.

## 6. Side effects after commit

`notifyPostParticipants`, `recalculateTrustLevel` and `writeAuditLog` run after the transaction resolves (`forum-core.ts:686-701`). This is a common, deliberate trade: the post is the source of truth, and the side effects are best-effort. The cost is that a crash between commit and audit leaves a post with no audit row and no notifications. There is no outbox or retry. Keep that in mind when reading the success-path tests.
