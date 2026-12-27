# goal-tree

## Purpose

Read-only navigation of the shared goal tree ("Point At"): zoomable nested tiles, each task's card (the body of the zoom view's cards), role views (thinking work for token donors, actions for executors) and search. Changes happen through agents over MCP, so the UI never writes; it points people at the MCP URL instead. The tree is the app's home route.

## Structure

| Layer      | Path                                                 | Purpose                                                                                                                                                                                                                                                                          |
| ---------- | ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Types      | `types/goalTree.types.ts`, `types/goalTreeLabels.ts` | API shapes (copied from the prototype store) and display labels/copy                                                                                                                                                                                                             |
| Services   | `services/goalTreeApiService.ts`                     | Plain `fetch` client for the `point-at` Edge Function read API; function URL, region pin, MCP URL and `PointAtNotConfiguredError` come from `src/shared/services/pointAtFunctionService.ts` (shared with agent tokens). `myStepGroups.ts` orders and filters the "My tasks" list; `knownGoal.ts` finds a task in the lists already loaded; `lastList.ts` remembers the list to go back to |
| Hooks      | `hooks/useGoalTreeQueries.ts`                        | TanStack Query hooks with `goalTreeKeys`; the hint gets the MCP URL from `src/shared/hooks/usePointAtMcpUrl.ts`                                                                                                                                                                  |
| Components | `components/Goal*.tsx`, `AgentHint.tsx`              | Tiles (`GoalTile`; its bottom row is `GoalTileFacts` in the same file), rows, pills, the task card, nav + search, query-state wrapper, agent hint                                                                                                                                                                                                 |

Pages (thin): `src/pages/goal-tree/` — `/` (roots), `/nodes/:id` (the zoom view of `src/features/task-explorer/`, with this feature's card as each task's body), `/views/:role` (`donor` or `executor`), `/search?q=`, wired in `src/App.tsx`.

## Dependencies

- Edge Function `point-at` (`supabase/functions/point-at`): `GET /api/roots`, `/api/nodes/:id`, `/api/search?q=`, `/api/views/:role` (with `max_duration`, `max_cost`, `requirement` filters); MCP at `/mcp`. Called with the publishable key via `getEdgeFunctionConfig` in `src/shared/services/supabaseService.ts`. Every call (and the MCP URL shown in the hint) adds `forceFunctionRegion=eu-west-1`, so the function runs next to its database; unpinned, each query crosses regions and a goal page took about 4x longer (measured 2026-11-08).
- Kit components `Card`, `Badge`, `Alert`, `Input`, `PageLoadingState`; `formatRelativeTime` from `src/shared/utils/`; `react-router-dom`, `@tanstack/react-query`.
- Colors come only from theme tokens (`success`, `warning`, `info`, `primary`, `muted`).

## Decisions

- The tree is the home route.
- Read-only by design: no mutations, so no optimistic-update code.
- The home page hint (`AgentHint`) shows the plain connector link (`usePointAtConnectorUrl`) and links to `/agents` ("Connect your agent"); agents log in through it (`src/features/agent-login/`).
- Prototype zoom animations and hash routes were not ported; React Router paths replace them.
- Adoptions (`adopt_roots`) need no UI of their own: an adopted root disappears from the roots list and shows under its new parent, and its event reads "placed it under a bigger goal".
- Long words (titles without spaces, URLs) wrap through the global `overflow-wrap: anywhere` on `body` in `src/index.css`, not per component.
- Lists (tiles, rows) cut a title off after 3 lines with the full text on hover; the goal's own card shows it in full.
- A task's card shows only what the task is and what to do: status pills, title, the next action, a human step's instructions and unclear/overtaken notes. Its parts and its place show as the zoom view's threads, so the card has no breadcrumbs or subtask tiles. Everything else (done check, time, needs, verification, claim, split reasoning, links, relations, history, dive, graph and agent-view links) sits under "More about this task" (owner decision 2026-12-07: disclose as the person needs it).
- Relations show in one "Related goals" panel, each line worded from the focused goal ("Blocked by", "Blocks", "Also serves", ...); the wording is shared with the graph view (`src/shared/types/taskRelations.ts`). A task with parts links to its graph ("Show as graph", `src/features/task-graph/`) and to the dive (`src/features/task-explorer/`), both under "More about this task".
- A goal's links (its context: documents, pages, results written elsewhere) show in a "Links" panel and open in a new tab; Point At stores no files.
- A task's card has one slot for an action under its main text; the page fills it with "Open in Claude" (`src/features/agent-context/`) while the task is open. My tasks rows get the same button beside them, because the row itself is a link.
- Every task page links to "What an agent sees on this task" (`/nodes/:id/agent-view`, `src/features/agent-context/`).
- Private goals carry a "Private" badge. A public goal shows how many private steps of other people also serve it, as a count only.
- `/me` ("My tasks", in the nav when signed in) is a plain list, not a new kind of board (owner decision 2026-12-23: use the known task-list pattern; the structure behind it is Point At's own part). It shows every open step with nothing open below it in the goals the person owns, public or private, plus what they claimed, grouped by goal. Within a goal: claimed, then for a person, then for an agent, then stuck (blocked, or claimed by someone else). A step not marked for anyone counts as agent work, because splitting is thinking work. Rows name what a blocked step waits for. Order and filter: `services/myStepGroups.ts`; data: `steps` in `GET /api/me/tasks`. Goals made before sign-in existed (2026-11-23) have no owner and are missing until someone claims a step.
- Work-list rows show "Idle N days" (from 3 days) and "N tasks wait on this", so stalled work is visible when someone comes back; there are no reminders (vision: everything happens in the loop). A human step's page shows its follow-up under "Then".
- Reads go through the shared `fetchPointAtJson` (`src/shared/services/pointAtFunctionService.ts`), also used by the graph view.
- The role views filter on time (up to half a day; longer tasks stay under "Any time"), "No money needed" and a "Needs…" text that applies on Enter, like the site search. Tasks without a time estimate are left out when filtering on time, and the empty state says so.
- The filter bar lives in the role-view page (`GoalRoleViewPage.tsx`): it is page-only UI and the components folder is at its file budget.
- A clicked task shows at once from what the loaded lists already say about it (TanStack Query `placeholderData` in `useGoalNode`), and "More about this task" says it is loading until its own answer is in. So every list endpoint must keep returning full summaries; a trimmed row would show a trimmed card. No fetch on hover: it would cost a function call per row passed over and only speed up "More" (v0.44.0).
- The arrow on a task goes back to the last list shown, or to all goals when the task was opened directly, and its label says which. `GoalTreeShell` notes the list; a new list page needs its path in `lastList.ts` (orchestrator decision on the owner's "quicker" request, v0.44.0).
