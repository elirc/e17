# `src/app/actions.ts`

## What This File Is For
This file defines Next.js server actions used by form submissions across the app.

It is a server adapter layer. It translates `FormData` into calls to the service layer, then handles redirects and cache revalidation.

## Why This File Matters
It is the clearest example of how UI forms connect to business logic in this repo.

Broader concepts it teaches:
- thin server-action design
- transport parsing versus domain validation
- how redirect-based workflows differ from JSON APIs

## Key Exports / Main Units
Notable actions:
- `registerAction`, `loginAction`, `logoutAction`
  - Auth form handlers.
- `forgotPasswordAction`, `resetPasswordAction`
  - Password lifecycle handlers.
- `createTopicAction`, `createReplyAction`
  - Discussion write handlers.
- `deletePostAction`, `recoverPostAction`
  - Post lifecycle handlers.
- `toggleLikeAction`, `toggleBookmarkAction`
  - Toggle handlers.
- `flagContentAction`
  - Reporting handler.
- `markNotificationAction`, `updateNotificationPreferencesAction`
  - Notification handlers.
- `createThreadAction`, `sendMessageAction`
  - Messaging handlers.
- `performModerationActionAction`
  - Staff moderation form handler.
- `createCategoryAction`, `createTagAction`
  - Admin/staff creation handlers.

Helper functions:
- `getString()`, `getStringArray()`, `getBoolean()`
  - Small form-parsing helpers.

## How It Works
Most actions follow the same pattern:
- ensure the right user state with `requireUser()` or `requireStaffUser()`
- parse `FormData` into a simple object
- call a service from `src/lib/*`
- revalidate relevant routes
- redirect to the next page

This file intentionally does not repeat deep validation. It lets the services run Zod parsing and business-rule checks.

One subtle responsibility it does own is redirect choreography. For example:
- reply actions redirect to a post anchor
- like/bookmark/delete/recover actions redirect back to the current path

## How It Connects To Other Files
Inbound relationships:
- page components use these actions directly in `<form action={...}>`

Outbound relationships:
- calls auth, admin, forum, messaging, moderation, and db services
- works closely with page components that must provide the right hidden inputs

## Important Design Choices
- Keep actions thin
  - Reduces duplication and keeps shared rules in services.
- Use helper functions for primitive `FormData` extraction
  - Practical, though still somewhat stringly typed.
- Revalidate and redirect in the adapter layer
  - Good separation from domain services.

## Things A Junior Dev Should Notice
- This file is allowed to know about navigation and cache invalidation.
- It should not become the place where real business rules live.
- Hidden fields such as `path`, `topicId`, or `targetType` are part of the contract between forms and actions.

## Code Review Lens
Focus on:
- whether the action calls the right service helper
- whether it enforces the right authentication precondition
- whether it redirects or revalidates the right path
- whether `FormData` parsing is robust for booleans, arrays, and optional fields

Easy-to-miss risks:
- forgetting to revalidate a page after a mutation
- parsing a checkbox or array incorrectly
- doing privileged work after `requireUser()` when `requireStaffUser()` was needed

## Common Change Scenarios
- Add a new form submission flow
  - Also inspect the corresponding page and service contract.
- Change the redirect target after a mutation
  - Also inspect hidden path fields and anchor behavior.
- Add a new multi-select form field
  - Also inspect `getStringArray()` usage and validation schemas.

## Suggested Exercises
- Trace `createReplyAction()` from a `<form>` submit to its redirect destination.
- Identify which action here is most likely to break if a hidden field is removed from the page.
- Compare one server action with its corresponding API route and note what each layer owns.

## Observed Facts vs Inference
Observed from code:
- The actions parse `FormData`, call services, and handle redirect/revalidation.
- They generally avoid owning the deeper business rules themselves.

Inference / likely intent:
- The codebase uses server actions as ergonomic UI adapters, not as a second service layer.
