# Brief — Every step says who does it

Task: Every step says who does it · Lap: temp_job_who-does-it · Harness: v0.44.0

## Problem

A person's My tasks page opens nearly empty because steps are created without saying who does them, so plain human actions sit in the folded "for your agent" line.
Evidence / Workaround: owner's own data, 2027-01-01 (orchestrator): 3 of 18 open steps are marked for a person, 15 for nobody · an agent has to call `mark_leaf` on each step later.

## Research

Rung 2, the thing. Kind: problem; the outcome is set by the orchestrator.

- What exists: `nodes.leaf_type` (`agent`, `human` or null), set only by `Store.markLeaf`; `Store.split`, `createRoot` and `createFollowUp` leave it null. A database check requires who, what, how and done check on a human leaf.
- Route at v0.44.0: `split_node` → children with `leaf_type` null → `myTaskList` says `undecided`; `myStepGroups.stepKind` puts them under `agent`.
- Null means two things: nobody said, and still to be split. Nothing stores the difference.
- Not looked at: how each agent platform caches tool lists.

## Success check

After a split whose children say `person`, `agent` and `split`, `my_tasks` returns them as `person`, `agent` and `to_split`; a child that says nothing returns as `undecided`, and both the split's reply and `my_tasks` name it as needing an answer.

## Owner test

app — after the deploy: ask the agent to split a goal; the human steps show at the top of My tasks. The preview alone shows only the new wording on folded rows, because the function has no staging.

## In scope

- `split_node` children and `create_root` take `done_by`: `person` | `agent` | `split`, with the fields a leaf needs.
- `report` "done" on a leaf with a follow-up takes the same answer for the follow-up.
- "Still to split" is kept apart from "nobody said" (storage: D2).
- Replies and `my_tasks` name the steps without an answer. For steps already on a person's list the agent proposes and the person confirms; for a step it creates, the agent answers itself (D8).
- Process document, tool texts, hand-off prompts; the folded row says which of the two it is.

## Out of scope

- Will NOT do: change the existing undecided steps — excluded (live data; the orchestrator does that with the owner)
- Will NOT do: write from the website — excluded (recorded decision)
- Will NOT do: guess who does a step from its title — excluded (judgement stays with the agent)
- Will NOT touch: which steps My tasks opens on, `mark_leaf` rules, `adopt_roots`

## Edges

| Feature area        | Loop today                                                                                       | Hook point                                                | Ride / new                                     |
| ------------------- | ------------------------------------------------------------------------------------------------ | --------------------------------------------------------- | ---------------------------------------------- |
| `point-at` function | `split_node` → `Store.split` → insert per child → `saveNodeDetails` → reply with `check_overlap` | after each child's insert; `createRoot`; `createFollowUp` | ride — `markLeaf` already holds the leaf rules |
| `goal-tree`         | `GET /api/me/tasks` → `splitMySteps` → rows worded by `describeMyStep`                           | `describeMyStep`, step type                               | ride                                           |
| `agent-context`     | My tasks buttons → `agentHandoffPrompt.ts` → prompt                                              | new-task and whole-list prompts                           | ride                                           |

Overrun rule (skill-loop D51): a diff that touches a feature area **not** in this table stops the lap.

## Foundation signals

- none met
- Absorbed: none

## Size

M — one migration, three feature areas.
Cut into laps: none

## Decisions

DECISIONS.md D1–D8.
Claim check: 9 confirmed · 0 refuted · 0 unverifiable
