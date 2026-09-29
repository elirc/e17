# `src/lib/messages.ts`

## What This File Is For
This file owns private messaging behavior.

It is a focused domain service for creating threads, listing inboxes, loading one thread, and sending replies.

## Why This File Matters
It is a good example of a subsystem that is related to the forum but has its own access rules and state transitions.

Broader concepts it teaches:
- participant-scoped visibility
- thread/message modeling
- event-like side effects without a separate event bus

## Key Exports / Main Units
- `createPrivateThread()`
  - Creates a new thread, participant rows, and the opening message.
- `getInbox()`
  - Returns the current user's visible threads with summary info.
- `getThread()`
  - Loads a full thread and enforces participant visibility.
- `sendMessage()`
  - Adds a message to an existing thread and emits notifications.

## How It Works
The subsystem is built around participant membership.

### Thread Creation
`createPrivateThread()`:
- ensures baseline data exists
- checks whether the sender is allowed to use private messaging
- validates thread input
- deduplicates participant IDs
- confirms all participants exist
- creates the thread, participant join rows, and first message in one write
- sends notifications to recipients

### Inbox Read
`getInbox()` only returns threads where the current user is:
- a participant
- not marked as having left
- not banned

That is the main visibility rule for messaging in this app.

### Thread Read
`getThread()`:
- loads participants and messages
- verifies the current user can view the thread
- updates `lastReadAt`

That means a read also mutates state, which is common for messaging but easy to forget.

### Reply Send
`sendMessage()`:
- validates input
- reuses `getThread()` for access control
- creates the message
- bumps the thread's `updatedAt`
- sends notifications to other participants

## How It Connects To Other Files
Inbound relationships:
- server actions and message pages call these helpers
- tests cover thread visibility and trust gating

Outbound relationships:
- depends on `permissions.ts` for PM capability gating
- depends on `validators.ts` for thread/message contracts
- writes notification rows that are later read by forum notification surfaces

## Important Design Choices
- Access control through participant rows
  - Natural for messaging.
  - Requires callers to respect join-table semantics.
- Reuse `getThread()` during send
  - Avoids duplicating visibility checks.
  - Means a send path also triggers read-side behavior like `lastReadAt`.
- Notifications emitted inline
  - Simple and easy to follow.
  - Couples messaging writes to notification persistence.

## Things A Junior Dev Should Notice
- Message visibility is not just "is authenticated."
- `updatedAt` on the thread is part of inbox ordering behavior.
- Deduping participant IDs before write is a quiet but important correctness detail.

## Code Review Lens
Focus on:
- participant visibility correctness
- whether notifications respect recipient filtering
- whether thread ordering metadata stays current
- whether group versus direct logic remains coherent

Easy-to-miss risks:
- a user seeing a thread after leaving or being banned
- duplicate participants in the same thread
- missing notifications for some participants

## Common Change Scenarios
- Add group thread management
  - Also inspect participant state fields and inbox reads.
- Add message deletion or hiding
  - Also inspect thread reads, moderation, and notification history.
- Add unread counts
  - Also inspect `lastReadAt`, inbox queries, and test coverage.

## Suggested Exercises
- Trace the visibility rule that prevents a non-participant from reading a thread.
- Explain why `getThread()` updates `lastReadAt`.
- Propose a test for "participant leaves thread, then tries to access it again."

## Observed Facts vs Inference
Observed from code:
- Messaging access is participant-based.
- Sending a message updates thread ordering metadata and notifies other participants.

Inference / likely intent:
- The subsystem is intentionally small and conservative, prioritizing clear access rules over feature richness.
