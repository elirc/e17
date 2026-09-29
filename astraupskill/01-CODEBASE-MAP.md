# Map

`createReply` parses `createPostSchema`, finds the topic by id with category, checks topic state and posting rules, validates content, then enters `$transaction`. Inside it finds the last post position, creates a post with topicId, authorId, parentPostId, content, and position, then updates topic and user counters. The new parent lookup sits after posting rules and before `$transaction`. The schema names `Post.topicId` and optional `parentPostId`; the relation does not itself enforce that both posts share a topic.

The test invokes the service directly. Route form parsing, authentication, notification, trust recalculation, and audit are outside its boundary.

The caller [createReplyAction](../src/app/actions.ts) obtains the authenticated user, reads form values, normalizes an empty parent id to undefined and calls this service. Only after success does it look up the topic slug, revalidate the page and redirect to the new post anchor. The [Prisma model](../prisma/schema.prisma) has separate topic and self-referential parent foreign keys. Neither relation compares the parent's topicId with the child's. Inside the service, notifications and trust recalculation follow the transaction; audit is last. A later failure is therefore not evidence that the already-completed transaction was rolled back.
