# Brief: My tasks list

Size: S · Owner test: app (`/me`, signed in)

**Problem.** `/me` lists private root goals and claimed tasks only. The steps under a goal, and public goals the person owns, are missing, so the list doesn't say what to do or what is stuck.

**Success check.** Signed in, `/me` shows every open step of the person's own goals (public and private) and everything they claimed, grouped by goal, ready steps before blocked ones, and each blocked step names what it waits for.

**In scope.** `steps` on `GET /api/me/tasks`; the list with a filter (all, for me, for my agent, stuck).
**Not.** Claiming or reporting on the website (own backlog task), a kanban board, changes to the MCP `my_tasks` tool, ownership backfill for goals older than sign-in, changes to the zoom view.

| Edge | Relation |
|---|---|
| `goal-tree` (page `/me`, `GoalRow`) | ride |
| `point-at` function (`Store`, `/api/me/tasks`) | ride, additive field |

Claim check: read directly in the code (`Store.myTasks`, `createRoot`, `split`, `visible_nodes`); no subagent run.

## Plan

Acceptance tests: `store.test.ts` (which steps are returned, blockers, other people's goals left out) and `myStepGroups.test.ts` (grouping, order, filter).

1. `Store.mySteps()` plus the route. Gate: store tests.
2. `myStepGroups.ts`, types, `GoalRow` "Waits for", page. Gate: Vitest, type-check, lint, structure.
3. README, deploy the function, browser check.
