# Brief — Open a task in Claude with one button

Task: Open a task in Claude with one button · Lap: temp_job_open-in-agent · Harness: v0.44.0

## Problem
A person whose agent does the work has no way to get from a task in Point At to that agent: they must open it, find the task's id and write the prompt themselves.

## Success check
On My tasks and on a task's page a link named "Open in Claude" points at `https://claude.ai/new?q=…`, whose decoded prompt names the Point At connector, the node id and the task link, asks to check first whether the task is outdated and then work on it, and holds the title only when the task is public; choosing ChatGPT changes every such link and is still chosen after a reload.

## Owner test
app — press the button on a row, on a task page and on the My tasks heading, on a phone and on desktop.

## In scope
- One button per My tasks row, one on a task's own card, one on the My tasks page for the whole list ("clean up what is outdated").
- Platform choice (Claude default, ChatGPT) and "Copy prompt" in a small menu beside the page-level buttons; the choice is remembered in the browser.

## Out of scope
- Will NOT do: buttons on search and role views; platforms that send a prompt without review (Perplexity, Mistral) or have no prefill (Gemini) — deferred; "Copy prompt" covers any other agent.
- Will NOT do: sync the choice between devices (needs stored account data) — deferred.
- Will NOT touch: the `point-at` function, `GoalRow`, the order and filters of My tasks.

## Edges
| Feature area | Loop today | Hook point | Ride / new |
|---|---|---|---|
| agent-context | Shows read-only what an agent is given; builds no prompt or outbound link | new service, hook and component here | ride — a hand-off prompt is agent-facing context |
| goal-tree | `GoalNodeDetailView` renders the task card from `GoalNodePage` | optional `action` slot under the frame | ride |
| pages/goal-tree | `MyTasksPage` renders `GoalRow`s, each one whole `<Link>`; `GoalNodePage` renders the card | pages compose the button (features may not import each other) | ride |

Overrun rule (skill-loop D51): a diff that touches a feature area **not** in this table stops the lap.

## Foundation signals
- Absorbed: none

## Size
S — one feature plus its direct neighbours, no migration.
Cut into laps: none

## Decisions
DECISIONS.md D1–D8.
Claim check: 7 confirmed · 1 refuted (what keeps a tree at one visibility is `store.ts`, not the database; the conclusion holds) · 0 unverifiable

## Plan
Acceptance test: `src/pages/goal-tree/MyTasksPage.test.tsx` and `src/features/agent-context/services/agentHandoffPrompt.test.ts`

Conflict & compliance: `app-code`, `architecture` (pages compose features), `api-integration` (link formats checked against docs, D2), `security` (no private title in a URL). No dependency, migration or function change.

1. Prompt, platforms and stored choice in `agent-context` with tests — gate: tests, types, lint.
2. Button and menu; compose on both pages — gate: full tooling list, browser check at phone and desktop width.
3. README lines for `agent-context` and `goal-tree` — gate: feature-docs.

Status: phases 1–3 done; checked in Chromium at 390 and 1280 px against stand-in data.
Notes during development: the loop-check security lens added D8; a closed-status check already existed in `goalTreeLabels.ts` and is reused.
