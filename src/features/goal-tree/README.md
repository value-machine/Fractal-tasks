# goal-tree

## Purpose

Read-only navigation of the shared goal tree ("Point At"): zoomable nested tiles, each task's card (the body of the zoom view's cards), role views (thinking work for token donors, actions for executors) and search. Changes happen through agents over MCP, so the UI never writes; it points people at the MCP URL instead. The tree is the app's home route.

## Structure

| Layer      | Path                                                 | Purpose                                                                                                                                                                                                                                                                         |
| ---------- | ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Types      | `types/goalTree.types.ts`, `types/goalTreeLabels.ts` | API shapes (copied from the prototype store) and display labels/copy                                                                                                                                                                                                            |
| Services   | `services/goalTreeApiService.ts`                     | Plain `fetch` client for the `point-at` Edge Function read API; function URL, region pin, MCP URL and `PointAtNotConfiguredError` come from `src/shared/services/pointAtFunctionService.ts` (shared with agent tokens). `myStepGroups.ts` splits and orders the "My tasks" list |
| Hooks      | `hooks/useGoalTreeQueries.ts`                        | TanStack Query hooks with `goalTreeKeys`; the hint gets the MCP URL from `src/shared/hooks/usePointAtMcpUrl.ts`                                                                                                                                                                 |
| Components | `components/Goal*.tsx`, `AgentHint.tsx`              | Tiles (`GoalTile`; its bottom row is `GoalTileFacts` in the same file), rows, pills, the task card, nav + search, query-state wrapper, agent hint                                                                                                                               |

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
- Lists (tiles, rows) cut a title off after 3 lines (2 on the My tasks opening list) with the full text on hover; the goal's own card shows it in full.
- A task's card shows only the title and what to do: the next action and a human step's text to send, plus "Private", done or overtaken, and unclear/overtaken notes. Its parts and its place show as the zoom view's threads, so the card has no breadcrumbs or subtask tiles. Everything else (who, how, what follows, done check, status, time, needs, labels, verification, claim, split reasoning, links, relations, history, dive, graph and agent-view links) sits under "More about this task" (owner decisions 2026-12-07 and 2026-12-27: disclose as the person needs it).
- Relations show in one "Related goals" panel, each line worded from the focused goal ("Blocked by", "Blocks", "Also serves", ...); the wording is shared with the graph view (`src/shared/types/taskRelations.ts`). A task with parts links to its graph ("Show as graph", `src/features/task-graph/`) and to the dive (`src/features/task-explorer/`), both under "More about this task".
- A goal's links (its context: documents, pages, results written elsewhere) show in a "Links" panel and open in a new tab; Point At stores no files.
- A task's card has one slot for an action under its main text; the page fills it with "Open in Claude" (`src/features/agent-context/`) while the task is open. On My tasks it stands beside the heading for the whole list and beside each folded row, because the row itself is a link.
- Every task page links to "What an agent sees on this task" (`/nodes/:id/agent-view`, `src/features/agent-context/`).
- Private goals carry a "Private" badge. A public goal shows how many private steps of other people also serve it, as a count only.
- `/me` ("My tasks", in the nav when signed in) opens on the ready steps a person does themselves, as one list of titles only, without the "Private" badge (owner decision 2026-12-27: agent steps are "viewable but not by default"). Two closed lines with a count hold the rest, grouped by goal: "for your agent" (ready agent steps, and steps not marked for anyone, because splitting is thinking work) and "waiting" (blocked, or claimed by someone else), whose rows name what they wait for. It is a plain list, not a new kind of board (owner decision 2026-12-23). It covers every open step with nothing open below it in the goals the person owns, public or private, plus what they claimed; claimed steps come first. Order and split: `services/myStepGroups.ts`; data: `steps` in `GET /api/me/tasks`. Goals made before sign-in existed (2026-11-23) have no owner and are missing until someone claims a step.
- Work-list rows show "Idle N days" (from 3 days) and "N tasks wait on this", so stalled work is visible when someone comes back; there are no reminders (vision: everything happens in the loop). A human step's page shows its follow-up under "Then" in "More about this task".
- Reads go through the shared `fetchPointAtJson` (`src/shared/services/pointAtFunctionService.ts`), also used by the graph view.
- The role views filter on time (up to half a day; longer tasks stay under "Any time"), "No money needed" and a "Needs…" text that applies on Enter, like the site search. Tasks without a time estimate are left out when filtering on time, and the empty state says so.
- The filter bar lives in the role-view page (`GoalRoleViewPage.tsx`): it is page-only UI and the components folder is at its file budget.
