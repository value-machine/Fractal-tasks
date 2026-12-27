# Decisions — my-tasks-mcp

Job: `temp_job_my-tasks-mcp`
Updated: 2026-12-27

## Closed

| id | topic | status | choice | source | notes |
|----|-------|--------|--------|--------|-------|
| D1 | brief | closed | Building: the MCP tool `my_tasks` also returns the open steps the My tasks page shows. Not: any change to the page or the website API. Size: XS. | loop-refine | Success check: an agent reading `my_tasks` gets the open steps of the person's public goals, not only private goals and claims · Owner test: none in the app; after the deploy, "Open in Claude" on My tasks should list steps of public goals · Edge: `point-at` function — ride |
| D2 | Shape of a step | closed | A short line per step (id, title, goal, status, who does it, how many parts and how many are closed, claim, blocked and by what, visibility, idle days), next to the unchanged `private_goals` and `claimed` | loop-refine | clear-winner: up to 200 full task records would fill an agent's context, and `focus_node` gives the rest. Rejected: the page's full `steps`; replacing the current fields (breaks agents that read them) |
| D3 | More than 200 steps | closed | The tool says the list may be cut off (`steps_note`) | loop-build | clear-winner: otherwise an agent takes a cut-off list for the whole one. Rejected: paging (nobody is near the limit as far as known) |

## Plan

Acceptance test: `supabase/functions/_shared/pointAt/store.test.ts`

1. `myTaskList.ts`, the tool, its description, the server instructions and the README — gate: Vitest, a real MCP call in Deno, docs and structure checks.
