# Development plan: Private or public for every task

## Summary

- **Goal:** any task or subtask can be private or public, without revealing a private one.
- **Why:** owner feedback 2027-01-01.
- **Brief:** `BRIEF.md`
- **Size:** slice 1 M; the whole outcome is three laps.
- **Acceptance test:** `supabase/functions/_shared/pointAt/privateSteps.test.ts` (passes)
- **Plan review:** Done 2027-01-01 (`plan-review.md`)
- **Scope / constraints:** built on `main` after `who-does-it` landed (198d470).

## Slices

Outcome: any task can be private or public on its own · Done when: in a tree with a private step under a public goal and a public step under that, every viewer sees the whole tree, and others see only "Private step" and counts of what is hidden.

1. **Private steps under a public goal** (this lap). Useful alone: plan your own part of a shared goal. Needs no placeholder, because nothing public hangs below a hidden task.
2. **Public steps under a private one.** `split_node` takes `public` under a private task; the placeholder appears in the tree, the zoom view, the graph and the path.
3. **Switch any task later.** `set_visibility` on every task, and adoption across visibilities.

## Design

**Rules that hold in every slice**

- `visible_nodes` stays the filter. Lists and search read it already; the counts in `summarySelect`, `mySteps`, `estimateBelow` and `reviewStats` read `nodes` and move to it. Only `blockedSql`, the loop checks and the walk over tasks to close keep reading `nodes`: they return yes or no, or are filtered before anything is returned.
- Hidden children are reached by one shared SQL expression that tests the child row itself and returns a number only (`privateSupport` uses it too). The placeholder (slice 2) is a separate read used only by the code that walks the tree; no other reader can receive one.
- A message, log line or result names a task only if the caller can see it.

**Slice 1: completion.** `child_count` and `done_child_count` count visible children. New `unseen_open_child_count`: direct children the viewer cannot see that are open. What holds a task open does not depend on who reports: its open public steps, and the open private steps of the task's own owner (D9). Someone else's private step never holds it, not even when that person reports; for a task without an owner no private step does. The task can then be done and still show "1 private step open". A refusal names the steps the caller can see and counts all the others, without saying whose they are. Closed private steps are not mentioned. Adding a private step and reporting the parent done both lock the parent row first (`select … for update`, which changes nothing in it), so they cannot pass each other.

**What slice 1 still reveals:** that an open private step exists and when the count changes; that a public task is blocked by a private one; that a relation would close a loop, without saying through what; and, from whether a report of done is refused or accepted, whether one of the hidden steps belongs to the task's owner. That last one follows from D9 and cannot be worded away.

**Slice 2: placeholder.** Carries `id`, `parent_id` and `private_placeholder: true`, with the fixed title "Private step"; no status, owner, labels, times, claim or events. Sorted after its visible siblings, by id, so its position says nothing about when it was made. Shown only if something visible hangs below it, found by climbing from private tasks that have a direct public child, never by searching down every private tree. `focus_node` and every write answer "No node with id"; only the zoom view may open it, to reach the steps below. It still reveals: that a private step exists, where it hangs, how many private levels lie between public ones, which public steps belong to it, that it is the same one over time, and, from the parent's count, whether it is open. Its owner can be read from its public steps, because only the owner can add those and they show who made them: the tool says so before one is added. The public steps' own words may hint at it. Those steps do not copy the private parent's labels. Only its owner can place a public goal under a private task.

**Slice 3: switching.** Only the task's owner; a task without an owner stays public. D13 and D14 set the reach. Steps other people made private are never touched and never mentioned beyond the count. Going public shows the task itself; its log, ended claims and split history from before stay with the owner, through filtered views so that a forgotten filter cannot show them. The reasoning on the task row itself is cleared at the switch and stays in the split history. Going private cannot take back what people already saw: the tool says so, and that the parent's own split text may still mention the step.

## Migrations

**Slice 1: none.** A cleanup of old log lines was planned and dropped: a read-only count on the live database found no private title in public text (orchestrator, 2027-01-01, D10).

**Slice 2: none.** The placeholder read is a query in the function.

**Slice 3: one column and three views**, additive and replay-safe:

```sql
ALTER TABLE public.nodes ADD COLUMN IF NOT EXISTS others_see_from timestamptz;
COMMENT ON COLUMN public.nodes.others_see_from IS
  'Set when a private task is made public: log, ended claims and splits from before this moment stay with the owner. Null: nothing is held back.';

CREATE OR REPLACE VIEW public.visible_node_events WITH (security_invoker = true) AS
SELECT e.id, e.node_id, e.actor, e.type, e.body, e.evidence, e.verification_level, e.verdict, e.created_at
FROM public.node_events e JOIN public.nodes n ON n.id = e.node_id
WHERE n.owner_user_id::text = nullif(current_setting('point_at.viewer', true), '')
   OR (n.visibility = 'public' AND (n.others_see_from IS NULL OR e.created_at >= n.others_see_from));

CREATE OR REPLACE VIEW public.visible_node_splits WITH (security_invoker = true) AS
SELECT s.id, s.node_id, s.kind, s.hypothesis, s.prediction, s.assumptions, s.child_ids, s.created_by, s.created_at
FROM public.node_splits s JOIN public.nodes n ON n.id = s.node_id
WHERE n.owner_user_id::text = nullif(current_setting('point_at.viewer', true), '')
   OR (n.visibility = 'public' AND (n.others_see_from IS NULL OR s.created_at >= n.others_see_from));

CREATE OR REPLACE VIEW public.visible_node_assignments WITH (security_invoker = true) AS
SELECT a.id, a.node_id, a.user_id, a.actor, a.role, a.started_at, a.ended_at, a.end_reason
FROM public.node_assignments a JOIN public.nodes n ON n.id = a.node_id
WHERE n.owner_user_id::text = nullif(current_setting('point_at.viewer', true), '')
   OR (n.visibility = 'public' AND (n.others_see_from IS NULL OR a.ended_at IS NULL
                                    OR a.started_at >= n.others_see_from));

REVOKE ALL ON public.visible_node_events, public.visible_node_splits, public.visible_node_assignments
  FROM anon, authenticated;
```

## Phase overview (slice 1)

| Phase | Goal | Gate | Status |
|-------|------|------|--------|
| 1 | Close L1 to L4 and the `unrelate` gap | leak tests, both viewers | Done |
| 2 | Private steps under a public task | acceptance test | Done |
| 3 | Counts on the site | component tests, browser check | Done |
| 4 | Process doc, tool texts, READMEs | tooling gate list; manual function test per `supabase/functions/point-at/README.md` after the deploy | Done; the deployed test is open |

### Phase 1: no names across visibility

- `startSplit`: read the blocker through `visible_nodes`; otherwise "blocked by a private task". `focus` gets the same nameless hint.
- `relate`, `unrelate`: `getNode` on both ends; log on `from`, or on the private end when only one is private; the line holds the type only.
- `closeOvertakenBy` / `openOvertakenBy`: walk all rows, close and return visible ones only; the note names no task. When the finished task is private, the event on a public one is logged by "Point At", not by the person.
- `created`, `adopted` and follow-up lines name no other task. The adoption line on the parent keeps the count and hypothesis.

### Phase 2: private steps

- `split` takes `visibility`. Private under public: signed in, parent open, not a leaf, not blocked; no update, event or `node_splits` row on the parent; owner is the viewer; hypothesis, prediction and assumptions go in each step's `created` line. Public under private: refused until slice 2.
- `summarySelect`, neighbourhood, `focus`: visible counts plus `unseen_open_child_count`. One query, the same for every caller, says what holds a task open (D9); `report` and `parentCheck` use it. `markLeaf` is refused for children the caller can see, as now, and for hidden steps of the task's owner (D15). `parentCheck` tolerates a hidden parent.
- `view` (donor), `reviewStats` and `estimateBelow` count visible children only.
- `mySteps`: a task whose only open steps are someone else's private ones is listed ("All parts closed: check it"), because it can be closed; the goal named is the topmost one the person can see.
- `setVisibility` (roots only until slice 3): nothing happens when the goal already has that visibility; it changes only rows the viewer owns; going private is refused when a step below is private already, or is public with another owner or none (`is distinct from`). So going public can never publish a step that was made private on purpose.

### Phase 3: site

- `GoalProgress` adds "1 private step open"; the task card says the same, also on a task that is done. A private step shows the "Private" badge to its maker.

### Phase 4: texts

- Process doc 2.5, 2.4 and change log, then `node scripts/sync-process-doc.mjs`; `split_node` and `set_visibility` descriptions; instructions; README of `point-at`, `goal-tree`, `task-explorer`.

## Conflict & compliance

- Applicable rules: `security`, `database`, `cloud-functions`, `app-code`, `code-style`, `testing`, `architecture`, `git-workflow`, `file-placement`.
- File placements: one new test file beside `store.ts`; no new folders.
- Reuse / packages: skipped, this is the app's own domain rule.
- Foundation cleanup: none beyond phase 1.
- Performance: one more correlated count per listed task, on `nodes_parent_idx`, like the two already there.
- Deploy order: PR preview (the site treats a missing `unseen_open_child_count` as 0) → the orchestrator deploys the function → owner test on the preview → merge. Until the merge the live site shows such a goal as 1 of 1 without the count.
- Protected files: none.
- Risks: `who-does-it` (PR 53, read at 93705bf, not landed) changes the same code. Its `startSplit` also sets `needs_split = false` on the parent: a private step under a public task skips that whole write. `done_by` works per child through `saveStepDoer` and needs nothing from this lap. `report` runs in one transaction there, which is where the parent lock goes. It adds `needs_split` to `visible_nodes`; no slice here changes that view. Reuse its `addAuthUsers` test helper.

## Review contract

- **Rules pinned:** `rules@911a0a3`: the applicable rules above
- **Required lenses:** pattern and precedent, naming, leaks; reuse and feature decomposition skipped (no new subsystem or feature)
- **Tooling gate:** `loop-check/references/rule-audit.md` § Tooling pass
- **Locked decisions:** `DECISIONS.md` Closed rows, Amendments

### Leak test matrix

Every path as an anonymous visitor and as another signed-in person: tree, task page, path, siblings, children, zoom view, graph, search, both work lists, overlap check, relations, events, split history, estimate, review stats, refusals (split, done, leaf, missing id), loop refusals, results of `report`, every write against the hidden id, and an unchanged parent row. The step is claimed, marked as a leaf, linked and worked on before the others read.

### Amendments

| # | Date | Source | Change | Applied to |
|---|------|--------|--------|------------|
| A1 | 2027-01-01 | plan-review | `set_visibility` cannot publish a step made private on purpose | Phase 2 |
| A2 | 2027-01-01 | plan-review | Automatic closing by a private task does not name the person | Phase 1 |
| A3 | 2027-01-01 | plan-review, then orchestrator | Cleanup of old log lines corrected, then dropped (D10) | Migrations |
| A4 | 2027-01-01 | plan-review | Deploy order and manual function test stated; tests work the step before reading | Compliance, phase 4, tests |
| A5 | 2027-01-01 | plan-review | Parent row lock; slice 2 climbs instead of descending; slice 3 filters through views; what each slice still reveals is written out | Design, Migrations |
| A6 | 2027-01-01 | orchestrator | Only the owner's private steps hold a task open (D9) | Design, phases 2 and 3, tests |

## Pattern & precedent

| Field | Value |
|-------|--------|
| **Capability** | Private and public tasks mixed in one tree |
| **Precedents** | GitLab confidential items, Asana private tasks, Notion nested pages |
| **Aspects reviewed** | nesting, what outsiders see, progress, cascade, side-channel leaks |
| **Nesting** | GitLab forbids a public child under a confidential parent; Asana and Notion allow it. The owner chose to allow it. |
| **Outsiders see** | From nothing (Jira links) through a nameless stub (Notion mentions, Asana blockers, the latter from a forum report) to a named stub (Drive). This plan: count, or nameless stub. |
| **Progress** | GitLab's totals include children you cannot view. This plan does the same, as a separate count. |
| **Cascade** | GitLab has none and asks for children first; Jira sub-tasks always follow. This plan: D13. |
| **Leaks** | GitHub (2017) and GitLab both leaked titles through side paths: duplicate events, linked items. Hence the matrix above. |
| **Verdict** | Acceptable product-specific |
| **Limits** | Documentation read through a summarizing fetcher; nothing tried live |

Sources: docs.gitlab.com (confidential issues, manage epics), help.asana.com (privacy and visibility), notion.com/help (sharing and permissions), support.google.com/drive/answer/14254362, bounty.github.com (2017-07-18).

## Notes during development

Advisory from the plan review, not in the contract:

- Event ids are one global sequence, so gaps hint at hidden activity. Exists today; the site uses the id only as a list key. Not done here.
- `list_feedback` gives a maintainer the task id and sender of feedback sent from a private task. Exists today.
- Old log lines on private tasks may name other private tasks; the slice 3 views keep them with the owner.

## Decisions made

| # | Topic | Choice | Precedent? |
|---|-------|--------|------------|
| 1 | Child counts | One lateral count per task instead of one per column, and `jit` off per request: compiling the queries took 1.5 s where running them took 30 ms (12,000 tasks) | |
| 2 | Hidden and missing ids | Every write gives the same answer for both; unexpected server errors are logged and reach the agent as one general sentence | `meta-build-mcp` § Guard on the server |
| 3 | Switching a goal | The whole tree is locked first, so a step added at the same moment is not missed | |
| 4 | Finishing a private step under a goal that was never split | No prompt to close the goal | |
