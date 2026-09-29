# Testing and debugging

The runtime test supplies a topic result, settings result, permission helpers, and Prisma post/transaction doubles. For a parent in topic B it expects the cross-topic error and transaction count zero. For a missing parent it expects the not-found error and zero transactions. This exercises the production function, not a copied validator.

A failing zero count means the guard was placed too late. A wrong error points to branch ordering. The original two-case draft is superseded by the five-case root run. It does not execute native Prisma, server actions, notifications, or audit.

The expanded suite has five named cases. In addition to the original refusals, it covers valid nested/top-level replies, a closed topic and a parent-query error. The success fixture supplies empty subscriptions and trust levels so actual internal orchestration can finish without native database access. It checks payload fields and both counter increments. A same-topic reply looks up its parent again during notification preparation; a top-level reply performs neither parent lookup. If this count changes, inspect the notification helper before blaming the new guard. Schemas, permissions, enum exports and external helpers remain explicit adapters; input validation and actual authorization are not proven.
