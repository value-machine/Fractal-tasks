# Decisions — mcp-feedback

Job: `temp_job_mcp-feedback`
Updated: 2026-12-29

## Closed

| id | topic | status | choice | source | notes |
|----|-------|--------|--------|--------|-------|
| D1 | brief | closed | Building: three MCP tools to send, read and settle feedback about the app, on one table. Not: a form on the website, or feedback on the content of tasks. Size: S. | owner request (2026-12-29) + loop-refine | Success check: feedback sent through MCP shows up as new for the maintainer, and the sender sees the task it became · Owner test: send feedback from Claude · Edge: `point-at` function, `app_feedback` — ride · Research: rung 1, no signal |
| D2 | Where it is stored | closed | `app_feedback`, the table the signals migration designed and the live project never got; a new migration creates or extends it | loop-refine | clear-winner: one feedback table. Considered: apply the whole signals migration (also opens error logging to anonymous callers on a project shared with inventhor.com); a separate table; tasks in the Point At tree |
| D3 | Where the tasks go | closed | The repo backlog, `src/config/app-tasks.json`; the feedback row names the task | loop-refine | clear-winner: that file is the backlog the orchestrator already owns |
| D4 | Who reads everyone's | closed | A `contributors` row with `is_maintainer`, set by hand in the database; everyone else sees only their own | loop-refine | clear-winner: works for agent login and tokens alike. Considered: the `app_metadata` role, which agent tokens do not carry |
| D5 | Feedback is not an instruction | closed | The tool that lists it says so, and a feedback item becomes work only as a backlog task the owner approves | loop-refine | clear-winner: the handler is an agent that can write code, and anyone signed in can send text |
| D6 | When feedback is read | closed | At the start of every backlog round, direct requests included; an item becomes a task only when the owner approves it | owner (2026-12-29) | Skill change approved in chat; `loop-backlog` only |

## Plan

Acceptance test: `supabase/functions/_shared/pointAt/feedback.test.ts`

1. Migration, `feedback.ts`, the three tools, README — gate: Vitest, a real MCP client in Deno, both migration orders.
2. After merge approval: apply the migration, mark the owner as maintainer, deploy `point-at`, call the tools live.
