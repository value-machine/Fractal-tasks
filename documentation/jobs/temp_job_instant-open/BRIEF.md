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
5. Arrow (D4): list links carry the list's path and name in the router's location state; moving between tasks in the zoom view keeps it; `GoalNodePage` hands the target and label to `TaskZoomView`, with all goals as the fallback. Gate: tests for from a list, after moving to another task, and opened directly.
6. `goal-tree` and `task-explorer` README lines; after-measurements with the same scripts; browser check on phone and desktop widths. Gate: full tooling list, with no lint warnings (harness-update-3 makes them fail).

### Acceptance test, ready to place

Verified failing on v0.44.0 (`expected undefined to match object`). Kept here until step 2 makes it pass, because pre-commit refuses a failing test. Save as `src/features/goal-tree/hooks/useGoalTreeQueries.test.tsx`:

```tsx
import { beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { createQueryClientWrapper } from "tests/test-utils";
import { goalTreeKeys, useGoalNode } from "@/features/goal-tree/hooks/useGoalTreeQueries";
import { fetchGoalNode } from "@/features/goal-tree/services/goalTreeApiService";

vi.mock("@/features/goal-tree/services/goalTreeApiService", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/features/goal-tree/services/goalTreeApiService")>()),
  fetchGoalNode: vi.fn(),
}));

const step = { id: "s1", title: "Call the venue", next_action: "Ask for a date" };

describe("useGoalNode", () => {
  beforeEach(() => {
    vi.mocked(fetchGoalNode).mockReset();
  });

  it("should show the list row's title and action when the task is still loading", async () => {
    let answer: (detail: unknown) => void = () => {};
    vi.mocked(fetchGoalNode).mockReturnValue(
      new Promise((resolve) => {
        answer = resolve as typeof answer;
      })
    );
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    queryClient.setQueryData(goalTreeKeys.myTasks("u1"), {
      private_goals: [],
      claimed: [],
      steps: [step],
    });

    const { result } = renderHook(() => useGoalNode("s1"), {
      wrapper: createQueryClientWrapper({ queryClient }),
    });

    expect(result.current.data?.node).toMatchObject(step);
    expect(result.current.isPlaceholderData).toBe(true);

    answer({ node: { ...step, title: "Call the venue today" } });
    await waitFor(() => expect(result.current.isPlaceholderData).toBe(false));
    expect(result.current.data?.node.title).toBe("Call the venue today");
  });
});
```
