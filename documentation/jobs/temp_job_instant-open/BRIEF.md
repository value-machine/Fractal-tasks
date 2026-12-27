# Brief — Tasks open instantly

Task: Tasks open instantly · Lap: temp_job_instant-open · Harness: v0.44.0

## Problem
A person who clicks a task in a list waits about 0.5–0.8 s on a loading state before seeing its title and action, although the list they clicked already holds both.

## Success check
Clicking a task in a list shows its title and action from the list's own data while the task's request is still pending, and the full details replace it when the request answers.

## Owner test
app — in the preview, open My tasks, click a task: title and action are there at once; "More about this task" fills in shortly after; browser back and the top-left arrow both show the list at once.

## In scope
- A task's card shows from any loaded list (My tasks, role views, search, home tiles) or from a loaded parent task, while its details load.
- "More about this task" says it is loading instead of looking empty until the details are in.
- The task page's code loads in the background after the first page, so the first click does not wait for it.
- The top-left arrow on a task goes back to the list the person came from, or to all goals when the task was opened directly; its label says which (D4).

## Out of scope
- Will NOT do: fetching on hover or touch — excluded (D2); server or CORS changes — deferred; instant first paint of a task opened by direct link (no list loaded) — deferred.
- Will NOT touch: the zoom view's engine and threads; stale times.

## Edges
Added while building: `src/shared/utils/whenIdle.ts` (one new helper for the background load).

| Feature area | Loop today | Hook point | Ride / new |
|---|---|---|---|
| `goal-tree` | row click → `/nodes/:id` → `useGoalNode` fetches → `GoalQueryState` shows loading until it answers | `placeholderData` on `useGoalNode`; `GoalNodeDetailView` | ride |
| `src/pages/goal-tree/GoalNodePage.tsx` | renders `TaskCard` per card on the stage | passes the placeholder flag to the card | ride |
| `src/App.tsx` | every page is `lazy()`, nothing is preloaded | preload the task page's chunk when idle | ride |
| `task-explorer` | top-bar arrow always links to `/` | `ZoomTopBar` takes its target and label from the page | ride |

Overrun rule (skill-loop D51): a diff that touches a feature area **not** in this table stops the lap.

## Measurements (before)
Chromium in a cloud container against production, signed out, 2026-12-27, from `/views/executor`:

| Step | Time |
|---|---|
| Click → title, first task | 809 / 814 / 835 ms (3 runs), 771 ms (separate trace) |
| Click → title, page code already loaded | 485–672 ms (3 tasks); 788–792 ms when clicked right after going back |
| Browser back → list | 16–18 ms |
| Top-left arrow → home list, home not loaded yet | 818 / 837 / 1339 ms |

Where a click's time goes: page chunks (first click only) 100 ms in the trace, up to about 0.5 s in the runs; then a CORS preflight, 200–410 ms, before each new task URL; then the request itself, about 235–405 ms. Task and neighbourhood requests run in parallel; the card does not wait for the neighbourhood on a fresh open. No cold start was seen in these runs.
Not measured: signed-in requests. In code each adds a Supabase Auth check in the function (`apiViewerId`), so signed-in waits are likely longer. The function logs were not readable (permission denied).

## Measurements (after)
Production build of this branch served locally in the same container, against the same live data, signed out, 2026-12-27, desktop (1280 px) and phone (390 px) widths:

| Step | Before | After |
|---|---|---|
| Click → title, first task | 771–835 ms | 35 / 23 ms |
| Click → title, next task | 485–792 ms | 9 / 9 ms |
| Top-left arrow → list | 818–1339 ms (went to all goals) | 61 / 56 ms (goes to the list) |
| Browser back → list | 16–18 ms | 11 / 11 ms |
| Everything under "More" in | with the title | 462 / 493 ms after the title |

No page code is requested on a click. Local serving makes page code load faster than on Cloudflare; the task data came over the network both times. Not measured: signed in.

All plan steps done.

## Foundation signals
- Pre-existing, not in this lap: the query cache is cleared only by the app's own sign-out; a session that ends another way leaves cached rows, and the `goal-tree` keys other than `my-tasks` are not scoped by user → the orchestrator adds it to the backlog as its own task.
- Absorbed: none

## Size
S — one feature plus its page and `App.tsx`; no migration, no deploy.
Cut into laps: none

## Decisions
DECISIONS.md D1–D4.
Claim check: 8 confirmed (2 of them narrower than stated: fresh mount only, app sign-out only; corrected above) · 0 refuted · 0 unverifiable

## Plan

Acceptance test: `src/features/goal-tree/hooks/useGoalTreeQueries.test.tsx`

Compliance: `app-code`, `architecture` (service → hook → component → page), `testing`, `DOC_TANSTACK_QUERY.md`. No database, function or dependency change. Reuse: TanStack Query `placeholderData` from cached list data, its documented pattern for this.

1. `services/knownGoal.ts` + test: pure lookup of a task's summary in cached `goal-tree` data (lists, tiles' children, `steps` / `claimed` / `private_goals`, a loaded task and its parts), freshest entry first; wraps it as a `GoalNodeDetail` with empty panels. Gate: Vitest.
2. `useGoalNode`: `placeholderData` from that lookup. Placeholder, not `initialData`: it is never cached as the real answer and the fetch always runs. Gate: acceptance test green.
3. `GoalNodeDetailView` gets a `loading` flag: "More about this task" shows a loading line instead of empty panels. `GoalNodePage` passes `isPlaceholderData`. Gate: component test, type-check, lint, arch.
4. `App.tsx`: preload the task page's chunk once when the browser is idle (timer fallback where `requestIdleCallback` is missing). Gate: build, browser trace shows no chunk request on click.
5. Arrow (D4, D5): `GoalTreeShell` notes the last list shown; `GoalNodePage` hands the target and label to `TaskZoomView`, with all goals as the fallback. Gate: tests for from a list, after moving to another task, and opened directly.
6. `goal-tree` and `task-explorer` README lines; after-measurements with the same scripts; browser check on phone and desktop widths. Gate: full tooling list, with no lint warnings (harness-update-3 makes them fail).
