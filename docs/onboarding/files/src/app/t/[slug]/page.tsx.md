# `src/app/t/[slug]/page.tsx`

## What This File Is For
This file is the main page-level UI for viewing a topic and replying to it.

It is a server component entry point. Its job is to fetch the page model, assemble the screen from reusable components, and wire user actions to server actions.

## Why This File Matters
This file matters because it is one of the clearest examples of page composition in the repo.

A junior developer can learn several important ideas here:
- how a server component loads user-aware data
- how page-level code coordinates child components and actions
- how UI code can stay readable even when it carries permission-aware behavior

## Key Exports / Main Units
- `TopicPage`
  - The default page component for `/t/[slug]`.
  - Loads the current user and topic page model.
  - Renders topic metadata, post list, moderation-aware post controls, and the reply form.

## How It Works
The component starts by awaiting route params, then loading:
- the current viewer via `getCurrentUser()`
- the topic page model via `getTopicPage(slug, user)`

If no topic is returned, it calls `notFound()`.

After that, the rest of the file is mostly view assembly.

### 1. Topic header
The first section renders:
- category badge
- topic tags
- title
- reply/view/pinned summary

This is page-level presentation logic. It formats already-prepared data rather than computing domain rules itself.

### 2. Post stream
The main post list maps through `data.topic.posts` and renders `PostCard` for each post.

Before rendering, the page turns viewer-specific arrays into sets:
- `reactionSet`
- `bookmarkSet`

That is a small but smart choice because membership checks become simple and cheap during rendering.

Each `PostCard` receives:
- the post data
- whether the viewer can moderate
- whether this viewer liked/bookmarked the post
- server actions for like, bookmark, delete, and recover

The page also renders a small flag form per post for authenticated users.

### 3. Reply composer
The reply section is conditional on authentication:
- authenticated users get a form wired to `createReplyAction`
- anonymous users get a prompt to log in

The `Composer` gets a storage key based on topic ID, which suggests drafts are scoped per topic.

## How It Connects To Other Files
Inbound relationships:
- Next.js routes requests for `/t/[slug]` into this page file.

Outbound relationships:
- `src/lib/auth.ts` provides the current user.
- `src/lib/forum-core.ts` provides the topic page read model.
- `src/app/actions.ts` provides server actions for replies, flags, likes, bookmarks, delete, and recover.
- `src/components/forum/post-card.tsx` renders each post row/card.
- `src/components/forum/composer.tsx` provides the reply editor UI.
- `src/components/forum/tag-pill.tsx` and `src/components/ui/submit-button.tsx` provide smaller UI pieces.

Important contract:
- This page assumes `getTopicPage` already filtered data based on visibility and viewer permissions.

## Important Design Choices
- Server component page with server-loaded data.
  - Keeps data fetching close to page composition.
  - Avoids a lot of client-side loading code for the main topic view.
- Pass server actions into child components/forms.
  - Fits the app's Next.js style.
  - Couples UI behavior to action signatures, so action changes can ripple into the page.
- Precompute membership sets before render.
  - Cleaner than repeatedly scanning arrays during post rendering.

## Things A Junior Dev Should Notice
- This page is not "dumb," but most of its logic is composition logic, not business-rule logic.
- `viewerCanModerate` comes from the read model, so the page does not recompute moderation permissions itself.
- `viewCount + 1` is a presentation clue worth questioning in review. It may be compensating for when counts are updated, or it may just be a display shortcut.
- Hidden or deleted post behavior is largely decided upstream. If the UI looks wrong, the bug may be in the service layer, not the page.

## Code Review Lens
In review, focus on:
- whether the page is starting to absorb domain logic that belongs in services
- whether action wiring still matches the server action contracts
- whether authenticated and anonymous states are both handled clearly
- whether viewer-specific data is used safely and consistently
- whether page-level formatting choices accidentally hide real state problems

Subtle bugs a junior reviewer might miss:
- rendering controls that imply permission even when the action will later fail
- relying on `viewCount + 1` without understanding the real counting semantics
- breaking draft persistence by changing the composer storage key shape

## Common Change Scenarios
- Add a new post-level action such as "quote reply."
  - Inspect `PostCard`, server actions, and the service method that should receive the new behavior.
- Show more topic state in the header.
  - Inspect `getTopicPage` so the read model exposes the data cleanly.
- Change who can see the reply composer.
  - Inspect auth, trust gating, and category permission rules, not just the JSX condition.
- Add pagination or lazy loading.
  - Inspect the page model shape, route behavior, and how post-level viewer state is computed.

## Suggested Exercises
- Trace how a click on "Flag post" moves from this page into a server action and then into moderation data.
- Explain why `reactionSet` and `bookmarkSet` are created before the JSX loop.
- Propose one test case for the anonymous viewer path and one for a moderator path.
- Identify one piece of data that should stay in the service read model rather than being recomputed in this page.

## Observed Facts vs Inference
Observed from code:
- The page loads both the current user and a topic page model.
- It passes server actions down into forms and child components.
- It conditionally renders the reply form only for authenticated users.

Inference / likely intent:
- This page is meant to be the main "assemble the pieces" surface, with most deeper rules pushed into services and reusable components.
- The team appears to prefer server-first page composition over client-heavy orchestration for core discussion views.
