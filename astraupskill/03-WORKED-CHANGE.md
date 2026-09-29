# Worked change

Before, the method moved directly from `enforcePostingRules` to `$transaction` and wrote `parentPostId`. After, when the input has a parent id, it calls `prisma.post.findUnique({ where: { id }, select: { topicId: true } })`. Null raises `Parent post not found.`; a different topic raises `Parent post belongs to another topic.` Only equality reaches the existing transaction.

This keeps top-level replies unchanged because absent parentPostId skips the lookup. The transaction and counter updates remain exactly as before.

Read the exact [original](snapshots/forum-core.ts.original.txt) beside the current function. The new query selects only topicId because that is the field needed for membership validation. It does not fetch or expose the foreign parent's content. Existing transaction writes still compute position from the final post and increment both counters. The positive test starts at position three and verifies the new payload uses position four, the same author and topic, and the requested optional parent. It also checks that the returned object is the created object, catching an accidental return-value regression that rejection-only tests would miss.
