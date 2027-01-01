# Brief: Private or public for every task

Task: Private or public for every task · Lap: temp_job_task-visibility · Harness: v0.44.0 · Owner: value-machine

## Problem

A person can only keep a whole goal private, so a personal step towards a shared goal has to live in a separate tree.

## Research

Rung reached: 4. Kind: decided change (owner feedback 2027-01-01; placeholder approved), with four live defects found on the way.

**What exists** (read in `supabase/functions/_shared/pointAt/`, 2027-01-01):

- `nodes.visibility` and `nodes.owner_user_id` are per row; the view `visible_nodes` shows public rows plus the viewer's own. Nothing in the database requires a tree to be uniform.
- `Store.split` and `createFollowUp` copy owner and visibility (from the parent, from the finished leaf). `setVisibility` takes roots only and updates every row below. `adopt` refuses a different visibility or, for private goals, a different owner.
- A split writes its hypothesis, prediction, assumptions, `split_at` and status on the parent row, a row in `node_splits`, and a `split` event on the parent: all readable by whoever sees the parent.
- Mixed trees can already arise: adopting another person's public goal, then making the outer goal private, sets the adopted rows private while their owner stays the other person.

**Live leaks, reproduced on a scratch Postgres** (a private task related to a public one):

| # | Path | What others see |
|---|---|---|
| L1 | `startSplit` refusal | `blocked by "<private title>"` |
| L2 | `relate` / `unrelate` event on the public task | `blocked_by: <private title>` |
| L3 | `closeOvertakenBy` note and event on the public task | `Overtaken by "<private title>", which is done.` |
| L4 | `report` result (`overtaken` list) | id and title of the private task it closed |

Also reproduced: `unrelate` never checks that the caller can see `from`, so anyone who knows its id can remove a private task's relation and write in its log; a task whose parent is hidden cannot be reported done (`parentCheck` throws) and is missing from its owner's My tasks.

**Precedents:** `DEVELOPMENT_PLAN.md` § Pattern & precedent.
**Not looked at:** the live database (whether L2 and L3 already left private titles in public logs); the lap `who-does-it`, which changes the same split code.

## Success check

Another signed-in person and an anonymous visitor, reading every endpoint and tool around a public goal with an open private step, find nothing of that step except the count "1 private step open", while its maker sees and works on it as usual.

## Owner test

app: on a public goal, ask your agent to add a private step; open the goal signed in and in a private window.

## In scope (slice 1)

- A private step under a public task, by any signed-in person, owned by that person.
- Every read and write path around it reveals at most the count; L1 to L4 and the `unrelate` gap are closed.
- A public task with an open private step cannot be reported done, and shows the count.
- Process doc 2.5 rewritten for this slice, with its generated copy; tool texts.

## Out of scope

- Will NOT do here: a public step under a private one, with the "Private step" placeholder (slice 2); switching any single task, adopting across visibilities (slice 3).
- Will NOT do: sharing a private step with chosen people; private steps under a task marked as a leaf.
- Will NOT touch: public as the default for new goals; the My tasks "Add a task" line.

## Edges

| Feature area | Loop today | Hook point | Ride / new |
|---|---|---|---|
| `point-at` store | `split_node` → `Store.split` → `startSplit` writes on the parent, children copy owner and visibility | `split`, `startSplit`, `summarySelect`, `report`, `closeOvertakenBy`, `relate`, `unrelate`, `mySteps`, `markLeaf`, `setVisibility`, `reviewStats`, `estimateBelow` | ride |
| `point-at` MCP tools | `split_node` has no visibility | `split_node` input, instructions | ride |
| `goal-tree` | Tiles show `done_child_count / child_count` | `GoalProgress`, `GoalTileFacts`, `myStepGroups` | ride |
| `task-explorer` | `neighbourhood` counts visible children only | count on the card | ride |
| Process doc | 2.5 says only roots set visibility | 2.5 | ride |

## Foundation signals

- None taken beyond the leak fixes. Noted: deleting an account that owns private tasks fails on `private_has_owner` (reproduced): a separate task.

## Size

Whole outcome: larger than M. Slice 1: M.
Cut into laps: outcome `task-visibility`, three slices (`DEVELOPMENT_PLAN.md` § Slices).

## Decisions

`DECISIONS.md` D1 to D14. Recorded-decision conflict: the 2026-11-23 rule (root sets visibility) is replaced by the owner on 2027-01-01.
Claim check: 14 confirmed · 0 refuted · 0 unverifiable
