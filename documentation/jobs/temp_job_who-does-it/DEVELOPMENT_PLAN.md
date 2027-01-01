# Development plan: Every step says who does it

## Summary

- **Goal:** each new step records person, agent or still to split; existing steps without an answer are named to the agent.
- **Why:** My tasks can only open on human steps that are marked as such.
- **Brief:** `BRIEF.md`
- **Size:** M — one additive migration plus three feature areas
- **Acceptance test:** `supabase/functions/_shared/pointAt/stepDoer.test.ts`
- **Plan review:** Done 2027-01-01 (`plan-review.md`)
- **Scope / constraints:** phase 2 waits for the owner's yes on the column (D2). No deploy, no live writes.

## Phase overview

| Phase | Goal                                                                       | Gate                          | Status                                       |
| ----- | -------------------------------------------------------------------------- | ----------------------------- | -------------------------------------------- |
| 1     | `done_by` on new steps, roots and follow-ups; replies name what is missing | store tests, lint, type-check | Done                                         |
| 2     | Store "still to split"                                                     | migration tests in PGlite     | Blocked by D2                                |
| 3     | `my_tasks`, page wording, prompts                                          | unit tests                    | Note and prompts done; the rest waits for D2 |
| 4     | Process document, READMEs, real MCP call                                   | full tooling gate             | Process document and first MCP call done     |

## Conflict & compliance

- Applicable rules: code-style, architecture, app-code, database, security, cloud-functions, testing, file-placement
- File placements: `_shared/pointAt/stepDoer.ts` with its test, `supabase/migrations/*_point_at_needs_split.sql`
- Reuse / packages: skipped, small bespoke rules; `Store.markLeaf` keeps the leaf rules
- Foundation cleanup: none
- Risks / open questions: the function reads the new column, so it may only be deployed after the migration; the PR says so
- Standards diversions (repo / industry): none

## Review contract

- **Rules pinned:** `rules@911a0a3` — the applicable rules above
- **Required lenses:** Pattern & precedent, Naming; Reuse, Feature decomposition and Foundation cleanup skipped (no generic subsystem, no new feature, no debt met)
- **Tooling gate:** `loop-check/references/rule-audit.md` § Tooling pass
- **Locked decisions:** feature READMEs, vision, process document, `DECISIONS.md`

### Amendments

| #   | Date       | Source                            | Change                                                                                                                                                                    | Applied to  |
| --- | ---------- | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| A1  | 2027-01-01 | plan-review (database, functions) | No check constraint: the code keeps the two apart and a leaf type wins when read, so the previous function version still works after a rollback                           | Phase 2     |
| A2  | 2027-01-01 | plan-review (database, testing)   | `split` is only accepted for good once D2 is answered; phases 2 and 3.1 and the "To split" wording depend on it                                                           | Phases 1–3  |
| A3  | 2027-01-01 | plan-review (scale, precedent)    | `report` runs in its own transaction; `follow_up_step` is refused unless the outcome is "done" and the step has a follow-up                                               | Phase 1     |
| A4  | 2027-01-01 | plan-review (code-style)          | `stepDoer.ts` holds the one list of required leaf fields, the one writer for all three creation paths, both name mappings and the one note; `markLeaf` uses the same list | Phases 1, 3 |
| A5  | 2027-01-01 | plan-review (precedent)           | Reply field `undecided: { note, steps: [{ id, title }] }`; person fields without `done_by: "person"` are refused; `update_node` takes `done_by: "split"`                  | Phases 1, 2 |
| A6  | 2027-01-01 | plan-review (process 4.4)         | Blocked steps are left out of `undecided_note`                                                                                                                            | Phase 3     |
| A7  | 2027-01-01 | plan-review (testing)             | Acceptance test reads the answers back through `my_tasks`                                                                                                                 | Phase 3     |
| A8  | 2027-01-01 | plan-review (functions, security) | PR names the order: check the live view's columns, migration, advisors, function, then website; manual test steps in the function README                                  | Phase 4     |

## Phase 1: done_by

1. `stepDoer.ts`: the three answers, the person fields (who, what, how, follow_up), one check that reports every incomplete step by title and missing field, and the reply for steps without an answer.
2. `Store.split`, `createRoot`: check all steps before the first write; after each insert, `person` and `agent` go through `markLeaf`, `split` through one storage function. All inside the existing transaction, so one bad child saves nothing.
3. `Store.report`: optional `follow_up_step`, checked before the leaf is closed; refused when the leaf has no follow-up.
4. `mcpServer.ts`: the fields once, shared by `newNode`, `mark_leaf` and `report`. `done_by` stays optional for agents with a cached tool list (D3).
5. Gate: tests for each answer, missing fields, no half-saved split, no answer given, follow-ups.

## Phase 2: still to split (after D2)

1. Migration: `needs_split boolean not null default false`; check that it is never true together with a leaf type; recreate `visible_nodes` with the column last; repeat the revoke. Replay-safe.
2. Set by `done_by: "split"`, by unmarking a leaf, and by `update_node` for an existing step. Cleared by `split`, `adopt` and `markLeaf`.
3. Gate: each transition tested; the database refuses both at once.

## Phase 3: reading it back

1. `myTaskList.ts`: `done_by` gains `to_split`; `undecided_note` counts open steps without children and without an answer, and asks the agent to propose one for the person to confirm.
2. `describeMyStep`: "To split" for a step that needs it, "Not decided who does it" otherwise. Groups stay as they are (D5).
3. `agentHandoffPrompt.ts`: the new-task prompt asks to record who does it; the whole-list prompt asks for proposals on undecided steps.

## Phase 4: documents and a real call

1. Process document 0.11 (leaf and decompose sections, change log), `pnpm sync:process-doc`; server instructions; the four READMEs.
2. Gate: a real MCP client against the server with PGlite, old and new input shapes; the tooling gate list.

## Pattern & precedent

| Field                | Value                                                                                                                            |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| **Capability**       | An agent says who does a step in the call that creates it                                                                        |
| **Precedents**       | Issue trackers that set an assignee on creation and keep an "unassigned" or "needs triage" state                                 |
| **Aspects reviewed** | default state, backwards compatibility, error shape                                                                              |
| **Findings**         | Optional field with a visible untriaged state: aligns. Warning in the reply instead of refusal: aligns with additive API changes |
| **Verdict**          | Aligns with precedent                                                                                                            |

## Notes during development

- The `my_tasks` read-back test is an `it.todo` until phase 2: it needs the stored "still to split".
- A real MCP client in Deno with PGlite passed for the old shape, the three answers, an incomplete child, a follow-up and `my_tasks`. Not run: the deployed function with its own database driver.
- Advisory: `UNMARK_LEAF` leaves `leaf_follow_up` behind, so a split former leaf would create a stray follow-up. Fixed here, one word on an edited path.
- Advisory, not done: a maximum on the number of children per split.

## Decisions made

| #   | Topic | Choice | Precedent? |
| --- | ----- | ------ | ---------- |
