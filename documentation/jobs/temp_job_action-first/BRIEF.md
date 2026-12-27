# Brief — Show only what needs your action now

Task: Show only what needs your action now · Lap: temp_job_action-first · Harness: v0.44.0

## Problem

The owner opens My tasks to find what to do, and gets every open step with its details (17 steps, 9 of them blocked, on 2026-12-27), which leaves them "feeling blocked and stuck".
Evidence / Workaround: the owner's own report, one person · picking the ready steps out by eye or with the filter; cost unknown.

## Success check

With 17 open steps of which 9 are blocked, `/me` shows only the ready steps a person must do, as title-only lines; one tap on "N for your agent" shows the ready agent steps, and one tap on "9 waiting" shows the blocked ones with what each waits for.

## Owner test

app — `/me` signed in, then one human step's page, on a phone.

## In scope

- `/me` opens on one flat list of the ready steps a person must do (D2). A line is only the title (at most 2 lines, then an ellipsis).
- Ready agent steps, including steps not marked for anyone yet, sit in a closed fold "N for your agent".
- Everything not ready (blocked, or claimed by someone else) sits in a second closed fold, "N waiting", grouped by goal, in the existing rows.
- Removed from `/me`: the intro sentence, the four-way filter, and on ready lines the goal headings, "for whom / how", needs and idle texts.
- The task card leads with the title and the one thing to do (next action, or a human step's text). Who, how, what follows, open status, leaf type and labels move under "More about this task".

## Out of scope

- Will NOT do: a cap on the number of ready lines, a focus or "next task" mode, remembering whether the fold is open — deferred.
- Will NOT do: claiming or reporting on the website — own backlog task.
- Will NOT touch: Actions, Thinking work and search rows (`GoalRow` stays as it is); the zoom view and its threads; the `point-at` function and its data.

## Edges

| Feature area           | Loop today                                                                                                | Hook point                                                                   | Ride / new                                |
| ---------------------- | --------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | ----------------------------------------- |
| `goal-tree`: `/me`     | `useMyTasks` → `GET /api/me/tasks` → `groupMySteps` → sections of `GoalRow` in `MyTasksPage.tsx`          | `myStepGroups.ts`, `MyTasksPage.tsx`, `goalTree.types.ts` (filter type goes) | ride — same data                          |
| `goal-tree`: task card | `GoalNodePage` → `GoalNodeDetailView` → `GoalNodeFrame` plus a closed `<details>` holding `GoalNodeFacts` | `GoalNodeFrame.tsx`                                                          | ride — moves items into the existing fold |

`task-explorer` hosts the card and is not changed.

Overrun rule (skill-loop D51): a diff that touches a feature area **not** in this table stops the lap.

## Foundation signals

- none · Absorbed: none

## Size

S — one feature area, existing files, no migration.
Cut into laps: none

## Decisions

DECISIONS.md D1–D6.
Claim check: 10 confirmed · 0 refuted · 0 unverifiable

## Plan

Written on main cd41929 (v0.44.0); D2 answered 2026-12-27. Re-read `MyTasksPage.tsx`, `GoalNodeFrame.tsx` and `GoalRow.tsx` after updating from main: the open-in-agent lap may have added its button there.

Acceptance tests (written first; merged into the two test files that open-in-agent had added under the same names): `src/pages/goal-tree/MyTasksPage.test.tsx`, `src/pages/goal-tree/GoalNodePage.test.tsx`. They sit in `pages/` because `goal-tree/components` is at its file budget.

Compliance: `app-code` (thin page, logic in the service), `testing`, `file-placement` (README staged with the code), `code-style` § Naming. No new package, no server state change, no protected file.

Simplify: open My tasks and act · decisions on screen 4 filters → 2 folds · align gap none (a to-do list with a closed "waiting" group is the known pattern) · pick streamline (logged D1, D3).

1. `myStepGroups.ts`: replace `countMySteps`, the filter argument and `GoalMyStepFilter` with `splitMySteps(steps)` → `{ person, agent, waiting }`: `person` flat in `compareSteps` order, `agent` and `waiting` grouped by goal. `describeMyStep` covers folded steps only, "Blocked" before who claimed it. Update its test. Gate: Vitest, type-check.
2. `MyTasksPage.tsx`: ready lines (page-only component: title `line-clamp-2`, nothing else), then a `<details>` "N for your agent" and one "N waiting", each with the grouped `GoalRow`s and left out when empty, an empty line when nothing is ready that still offers the folds. Drop the intro and the filter. Gate: page test green.
3. `GoalNodeFrame.tsx`: title first, then next action or the human text; status only when closed, Private kept; who, how, follow-up, status, leaf type and labels move to `GoalNodeFacts`. Gate: card test green.
4. README lines for `/me` and the card (replace, don't add). Gate: tooling gate list.
5. Before and after screenshots, phone and desktop, on invented data of the same shape (17 steps, 3 goals, 9 blocked, long titles, a long message); count visible words. "Before" is main after open-in-agent.

Notes for the build, from the orchestrator (2026-12-27; check them against main after updating):

- open-in-agent puts its button in a row wrapper in `MyTasksPage.tsx` and in a slot in `GoalNodeDetailView.tsx`, not in `GoalRow`. Keep the wrapper around the rows in the "for your agent" fold, and keep the card's button in view on every task page that has it, the person's own steps included.
- The whole-list "Open in Claude" button in the My tasks heading stays visible on the opening screen, outside any fold (the owner's original request was that they couldn't see the link from the to-do app to the agent platform). Page test: it is visible with the folds closed.
- Adding an unsplit task must raise the "N for your agent" count (D7). Test it in `myStepGroups.test.ts`.
- The owner's list is now about 10 open steps in 2 goals, 4 blocked. The 17-step shape stays the test case for screenshots.
- After harness-update-3 lands, lint also fails on warnings.

### Built (on main b101ba4, all steps Done)

- Decided while building: the intro above the whole-list button ("Let your agent clean up what is outdated:") went too; the button now stands beside the heading. The tinted "Human action" box and the "Do" label on the card went. `GoalLabelPills` lost its last user and was removed; labels are one line under "More".
- Not touched, because instant-open edits them: `GoalNodeDetailView.tsx`, `GoalNodePage.tsx`, `useGoalTreeQueries.ts`, `App.tsx`.
- Measured in Chromium on invented data (17 steps, 3 goals, 9 blocked): visible words on `/me` 1304 → 57; page height on a 390 px phone 6546 → 844 px (one screen); a human step's card 158 → 95 words. No sideways scroll on phone or desktop.
