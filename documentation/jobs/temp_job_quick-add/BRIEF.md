# Brief — Add a task from the app

Task: Add a task from the app · Lap: temp_job_quick-add · Harness: v0.44.0

**HELD.** Build starts only when the orchestrator says `action-first` has landed (it rewrites `MyTasksPage.tsx`). `open-in-agent` landed in #46. Route B chosen (D1); route A dropped.

## Problem
A signed-in person has no way to add a task from My tasks: the page only says "Ask your agent to create a goal".

## Success check
Signed in on `/me`, submitting a line opens the person's agent platform (Claude by default) with a prompt that holds the line, names the Point At `create_root` tool and states the visibility, private unless the person switched it to public. The task shows on `/me` after the agent has added it.

## Owner test
app — add a line on `/me` in the preview, on a phone and on a desktop.

## In scope
- One line field with a submit button on `/me`, signed in only; a private/public switch, private preselected, always written into the prompt.
- With private chosen, one short line near the field says the text goes to the chosen platform when it opens (condition on D7).
- "Copy prompt" beside the button (`OpenInAgent` has it): the way to avoid the link, and the fallback if the link doesn't fill in the prompt. The typed text stays in the field after opening or copying.

## Out of scope
- Will NOT do: adding a step under an existing goal (that is a split and needs a hypothesis, process § 6); done check, labels, links or time fields; marking the line as a human step (needs who, what, how, done-signal, process § 3.3); editing or deleting; changing visibility of existing goals — deferred.
- Will NOT touch: the MCP tools and their public default; the `my-steps` query; sorting and filters on `/me`.

## Edges
| Feature area | Loop today | Hook point | Ride / new |
|---|---|---|---|
| `src/pages/goal-tree/MyTasksPage.tsx` | `/me` → `useMyTasks` → list of steps grouped by goal | above the list, signed in only | ride |
| `goal-tree` README | records "Read-only by design" | one line on the form | ride |
| `agent-context` (hand-off part) and README | prompt string → `OpenInAgentButton` → platform's new chat | `newTaskHandoffPrompt` in `agentHandoffPrompt.ts`; the form uses `OpenInAgentButton` | ride |

Overlap with sibling laps: `action-first` also edits `MyTasksPage.tsx`; it must land first.

Overrun rule (skill-loop D51): a diff that touches a feature area **not** in this table stops the lap.

## Foundation signals
- `goal-tree/components/` holds 10 files, the per-layer limit: the form is page-only UI in `src/pages/goal-tree/`, as the filter bar already is.
- Absorbed: none.

## Size
S: one form on top of `open-in-agent`. No migration, function change or deploy.
Cut into laps: none.

## Decisions
D1 to D4 and D6 closed; D5 dropped with route A.
Claim check: 13 confirmed · 0 refuted · 0 unverifiable

## Facts
- `createRoot` needs only `title`. Everything else is optional; owner = the request's viewer; status starts as proposed.
- **Visibility default is `public`** in the column default and in `newGoalVisibility`. An omitted value publishes the line, readable without signing in. There is no delete; `set_visibility` can hide it later, but only through MCP.
- A new root has nothing below it, so `mySteps` returns it as its own goal and step: it shows on `/me` as "To split" and counts under Agent, also for an errand meant for the person.
- `mySteps` returns the oldest 200 steps, so beyond 200 a new line would not show. Not solved here.
- The title limit (3 to 300 characters) lives in the MCP schema, not in the store.

## Plan

Acceptance test first: a unit test on the prompt (contains the line, `create_root`, the explicit visibility, the request to state it back; quotes, newlines, `&` and `#` survive encoding) and a page test on the link.
1. **Prompt. Done.** Build it with `open-in-agent`'s link builder and platform preference. It says: add this as a new Point At goal with `create_root`, visibility "private" (or "public" when switched), check overlap, do not split, and tell the person afterwards whether it was added as private or public. Gate: unit test.
2. **Form** on `/me`: the submit opens the chosen platform in the same tap, so phones don't block the window; copy says the task appears once the agent has added it, and links to `/agents` for people not connected.
3. **Records.** One line in the `goal-tree` README and one in the `agent-context` README (exception D7). Read-only stays true, and process and vision are unchanged.

No function change and no deploy. Costs: a Claude account with the Point At connector is needed, plus at least one send and possibly a tool approval per task; the line leaves the app in a URL. **Private depends on the agent passing `visibility: "private"`; if it leaves it out, the goal is public.** A server-side guard would need a function change, so it is not in this lap.
Prefilled links are undocumented by the vendors (`agentPlatform.ts`), so the form also needs the "Copy prompt" fallback.
