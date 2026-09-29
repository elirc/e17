# `src/components/forum/composer.tsx`

## What This File Is For
This file renders the forum's reusable markdown composer UI.

It is a client component. Unlike many other files in the repo, it runs in the browser and owns local interaction state.

## Why This File Matters
It is one of the few places where the codebase crosses from server-rendered composition into client-side state management.

Broader concepts it teaches:
- where local browser state is appropriate in an otherwise server-heavy app
- autosave using local storage
- preview-versus-edit UI state

## Key Exports / Main Units
- `Composer`
  - Reusable markdown input with write/preview tabs and optional draft persistence.

## How It Works
The component owns two pieces of state:
- `value`
  - the current textarea content
- `tab`
  - whether the user is writing or previewing

The initialization logic tries to restore a local-storage draft when:
- the code is running in the browser
- a `storageKey` is provided
- there is no explicit `defaultValue`

Then an effect debounces writes back into local storage using a short timeout.

The component renders:
- tab buttons
- a controlled `<textarea>`
- a markdown preview pane using `Markdown`

The hidden/show logic is handled through CSS classes instead of mounting/unmounting different components.

## How It Connects To Other Files
Inbound relationships:
- category and topic pages use this component for topic creation and replies

Outbound relationships:
- depends on `src/lib/markdown.tsx` for preview rendering
- depends on `src/lib/utils.ts` for class name merging
- relies on parent forms to provide surrounding submit logic

## Important Design Choices
- Controlled textarea
  - Simple and explicit.
  - Requires careful handling to avoid unnecessary renders.
- Local-storage drafts keyed by caller-provided `storageKey`
  - Good user experience.
  - Only as safe as the key design.
- Preview rendered in the same component
  - Convenient and reusable.
  - Means rendering behavior and input behavior live together.

## Things A Junior Dev Should Notice
- This component deliberately does not submit anything itself. It only owns local interaction.
- Draft persistence is caller-configured. That means page components are responsible for choosing stable keys.
- The fallback preview content `_Nothing to preview yet._` is a UX detail, not domain logic.

## Code Review Lens
Focus on:
- client-only API usage safety
- whether draft keys are stable and isolated
- controlled-input performance and correctness
- whether preview mode can get out of sync with the underlying value

Easy-to-miss risks:
- two different forms accidentally sharing the same `storageKey`
- browser-only behavior leaking into server render assumptions
- changing the storage behavior and restoring stale drafts into the wrong form

## Common Change Scenarios
- Add richer toolbar controls
  - Also inspect markdown parsing/rendering and whether formatting stays form-compatible.
- Clear drafts after successful submit
  - Also inspect the caller flow, because this component does not know when the server accepted the write.
- Add validation hints or character counts
  - Also inspect the relevant Zod constraints so UI hints stay aligned.

## Suggested Exercises
- Explain why this component is client-side while most pages are server-side.
- Find the `storageKey` values used by topic creation and reply forms and evaluate whether they are stable.
- Propose a safe way to clear the draft after a successful submit.

## Observed Facts vs Inference
Observed from code:
- The component stores draft text in local storage and toggles between write and preview modes.
- It depends on the parent form for actual submission.

Inference / likely intent:
- The team wants a better-than-basic posting experience without building a large custom editor.
