# e17 reply-parent integrity

The active e17 forum uses Next.js server actions and Prisma. `createReply` lives in [`src/lib/forum-core.ts`](../src/lib/forum-core.ts). It loads a topic, checks posting rules, and creates a post inside a transaction. The input permits `parentPostId`, but the old path copied that id into a new post without checking that the parent belonged to the same topic. The fix reads the parent first and rejects missing or cross-topic parents before opening the transaction.

The runtime test loads the exact production module with explicit Prisma and helper doubles. It covers both failure branches and asserts zero transaction calls. It does not claim native Prisma or Next.js execution. Read the source map, invariant, worked code, traces, and verification limits.

Start by drawing two topics, each with a post. Predict what happens when a client submits the second post's id while replying in the first topic. Then compare the before snapshot with the service and execute the focused lab. The expanded five-case suite also walks a valid child and a top-level reply through creation and counter updates. Finish by explaining why validating an id's existence differs from validating its relationship to another resource. This distinction transfers to comments on articles, tasks in projects and order items in carts.
