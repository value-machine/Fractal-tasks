# Brief — Add a task from the app

Task: Add a task from the app · Lap: temp_job_quick-add · Harness: v0.44.0

**HELD.** Build starts only when the orchestrator says `open-in-agent` has landed and passes on the answers to D1 and D2 (`DECISIONS.md` § Open).

## Problem
A signed-in person has no way to add a task from My tasks: the page only says "Ask your agent to create a goal".

## Success check
- **Route A:** signed in on `/me`, submitting a line creates one root goal with that title, owned by the person, with the visibility shown beside the field, and it appears in the list without a reload.
- **Route B:** signed in on `/me`, submitting a line opens Claude with a prompt that holds the line, names the Point At `create_root` tool and states the visibility; the task shows on `/me` after Claude has added it.

## Owner test
app — add a line on `/me` in the preview, on a phone and on a desktop.

## In scope
- One line field with a submit button on `/me`, signed in only; the visibility is always visible before submitting and always sent explicitly.
- Refusal and failure messages that keep the typed text.

## Out of scope
- Will NOT do: adding a step under an existing goal (that is a split and needs a hypothesis, process § 6); done check, labels, links or time fields; marking the line as a human step (needs who, what, how, done-signal, process § 3.3); editing or deleting; changing visibility of existing goals — deferred.
- Will NOT touch: the MCP tools and their public default; the `my-steps` query; sorting and filters on `/me`.

## Edges
| Feature area | Loop today | Hook point | Ride / new |
|---|---|---|---|
| `src/pages/goal-tree/MyTasksPage.tsx` | `/me` → `useMyTasks` → list of steps grouped by goal | above the list, signed in only | ride |
| `goal-tree` (services, hooks, types, README) | GET only; no mutations | A: create service and mutation hook. B: README lines only | ride |
| `open-in-agent` lap's code | Not found on `main` | B: its link builder and prompt | ride — must land first |
| `src/shared/services/pointAtFunctionService.ts` + `agent-tokens` service | signed-in POST lives only in `agentTokenApiService.ts` | A only: move the signed-in request to shared | ride |
| `supabase/functions/point-at` + `README.md` | `/api/me/*` → `signedInUser` → 401 or handler; no task write | A only: `POST /api/me/tasks` | ride, additive |
| `DOC_POINT_AT_PROCESS.md` (+ generated `processDoc.ts`), `DOC_APP_VISION.md` | § 4.1 "no separate task-creation mode"; § 5 agents through MCP; vision "not … its own task editor" | A only: one line each | ride |

Overlap with sibling laps: `action-first` also edits `MyTasksPage.tsx`; `open-in-agent` is a prerequisite for B.

Overrun rule (skill-loop D51): a diff that touches a feature area **not** in this table stops the lap.

## Foundation signals
- `goal-tree/components/` holds 10 files, the per-layer limit: the form is page-only UI in `src/pages/goal-tree/`, as the filter bar already is.
- Absorbed: none.

## Size
Route A: S (no migration; function route, shared request, one form). Route B: XS to S (one form on top of `open-in-agent`).
Cut into laps: none.

## Decisions
D1 and D2 open (owner, through the orchestrator); D3 to D6 closed.
Claim check: 13 confirmed · 0 refuted · 0 unverifiable

## Facts both routes rest on
- `createRoot` needs only `title`. Everything else is optional; owner = the request's viewer; status starts as proposed.
- **Visibility default is `public`** in the column default and in `newGoalVisibility`. An omitted value publishes the line, readable without signing in. There is no delete; `set_visibility` can hide it later, but only through MCP.
- A new root has nothing below it, so `mySteps` returns it as its own goal and step: it shows on `/me` as "To split" and counts under Agent, also for an errand meant for the person.
- `mySteps` returns the oldest 200 steps, so beyond 200 a new line would not show. Not solved here.
- The title limit (3 to 300 characters) lives in the MCP schema, not in the store.

## Plan

### Route A: the app saves the line
Acceptance test first: extend `supabase/functions/_shared/pointAt/` tests for the input check (missing or unknown visibility refused, title 3 to 300 after trimming, owner set, private hidden from others), and a page test that submits a line and sees it listed.
1. **Server, additive.** `POST /api/me/tasks` with `{ title, visibility }`. Runs `withStore(user.id, s => s.createRoot(...))` with the person's display name as actor. **`visibility` is required: missing is a 400, never public.** The input check is a small function in `_shared/pointAt/` so it can be tested. Returns 201 with the node. CORS already allows POST. Gate: store tests.
2. **Shared request.** Move the signed-in request from `agentTokenApiService.ts` to `pointAtFunctionService.ts`; both features use it. Gate: existing token tests.
3. **Client.** `createMyTask`, a mutation hook, and the form. The button is disabled while saving, so a double tap makes one task. On success refetch `my-tasks`, because the list row is computed by the server (goal, blockers). Correct the "Read-only data" comments. Gate: Vitest, type-check, lint, `arch:check`, `validate:structure`.
4. **Records.** `goal-tree` README Purpose and Decisions ("Read-only by design" becomes "one write: add a goal from My tasks"), function README routes, vision and process lines below, `pnpm sync:process-doc`.
5. **Deploy before the preview can be tested.** Needs the orchestrator's go-ahead: the deploy reaches production and every preview. Old clients never call the new route, so it is additive. No migration.

Rule effects: process § 4.1 says tasks arise on focus, with no separate creation mode, and § 5 gives writes on the website to human work only. The vision says "not a project-management app with its own task editor". One line in each: a person may write down a root goal on the website; splitting stays with agents. No rate limiter exists (open backlog task); the route is signed-in only, like MCP.

### Route B: the line opens Claude
Acceptance test first: a unit test on the prompt (contains the line, `create_root`, the explicit visibility; quotes, newlines, `&` and `#` survive encoding) and a page test on the link.
1. **Prompt.** Build it with `open-in-agent`'s link builder; no second copy. It says: add this as a new Point At goal with `create_root`, visibility "private" (or "public"), check overlap, do not split. Gate: unit test.
2. **Form** on `/me`: the submit opens Claude in the same tap, so phones don't block the window; copy says the task appears once Claude has added it, and links to `/agents` for people not connected.
3. **Records.** One line in the `goal-tree` README. Read-only stays true, and process and vision are unchanged.

No function change and no deploy. Costs: a Claude account with the Point At connector is needed, plus at least one send and possibly a tool approval per task; the line leaves the app in a URL. **Private depends on Claude passing `visibility: "private"`; if it leaves it out, the goal is public.** A server-side guard would need a function change, so it is not in this lap.
Assumption — unverified: how Claude's web, desktop and phone apps handle a prefilled prompt; `open-in-agent` settles it.
