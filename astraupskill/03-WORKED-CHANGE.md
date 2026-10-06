# Worked change

## The diff

Compare the pre-fix snapshot [snapshots/forum-core.ts.original.txt](snapshots/forum-core.ts.original.txt) with the current source:

```bash
diff --strip-trailing-cr astraupskill/snapshots/forum-core.ts.original.txt src/lib/forum-core.ts
```

The only difference is nine inserted lines after the original line 643:

```
643a644,652
>   if (input.parentPostId) {
>     const parent = await prisma.post.findUnique({
>       where: { id: input.parentPostId },
>       select: { topicId: true },
>     });
>     if (!parent) throw new Error("Parent post not found.");
>     if (parent.topicId !== topic.id) throw new Error("Parent post belongs to another topic.");
>   }
>
```

Before the fix, `enforcePostingRules` (line 642) was followed directly by `prisma.$transaction`. The transaction then wrote whatever `parentPostId` the client sent (now line 664).

## Why each line looks the way it does

- **`if (input.parentPostId)`.** Top-level replies skip the lookup entirely. The server action normalises an empty form field to `undefined` (`src/app/actions.ts:97`), so `""` never reaches here from the form path. The Zod schema (`validators.ts:29`) would accept `""` from the JSON path, and `""` is falsy, so the guard is skipped and the transaction is handed `parentPostId: ""`. At best the database's foreign-key check rejects it as a generic DB error rather than a domain error. That outcome was not executed here; Exercise 5 in 05-PRACTICE pins the service-level half of it.
- **`findUnique` rather than `findUniqueOrThrow`.** A missing row becomes `null`, so the service can throw its own domain message instead of Prisma's not-found error. Contrast with the topic lookup at line 633, which uses `findUniqueOrThrow` and surfaces Prisma's message.
- **`select: { topicId: true }`.** The guard needs one column. It does not load the parent's content or author, so nothing from a foreign post enters memory on the rejection path.
- **Two distinct messages.** "not found" and "belongs to another topic" are different client mistakes. Distinct messages let tests pin each branch with a regex (`/not found/`, `/another topic/`). One caveat: they also tell an API caller whether an arbitrary post id exists. In a forum where post ids are cuids and topic pages already expose them, that is low risk. A senior reviewer should still say so out loud.
- **Placed after `enforcePostingRules`.** A user who may not post learns nothing about parent ids.

## What did not change

The transaction body (lines 653-683) is byte-identical to the snapshot:

- position is still `(lastPost?.position ?? 0) + 1`
- `replyCount` is still incremented
- `postsCreatedCount` is still incremented
- the created post is still returned

Test 3 checks all of these for both a same-topic parent and no parent. It starts from a last position of 3 and expects the create payload:

```js
{ topicId: 'topic-a', authorId: 'u1', parentPostId: 'parent-a', contentMarkdown: 'hello', position: 4 }
```

It also checks that the returned object is the exact `created` object (`assert.equal(..., created)`). That catches a return-value regression that rejection-only tests would miss.

## A cost the fix adds

A same-topic reply now reads the parent twice: once in the guard (line 645) and once in `notifyPostParticipants` (line 227), which needs the author and preferences. Test 3 pins this with `parentPostId ? 2 : 0`. If you ever pass the guard's result into the notifier, that count drops to 1. Update the test deliberately rather than deleting the assertion.
