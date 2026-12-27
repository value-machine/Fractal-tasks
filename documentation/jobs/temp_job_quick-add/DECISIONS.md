# Decisions — Add a task from the app

Job: `temp_job_quick-add`
Updated: 2026-12-27

## Closed

| id | topic | status | choice | source | notes |
|----|-------|--------|--------|--------|-------|
| D3 | Where the line lands | closed | A new root goal | loop-refine | clear-winner. Rejected: under an existing goal, which is a split and needs a hypothesis (process § 6); a separate inbox, which is a second place for tasks |
| D4 | Fields | closed | Title and visibility only | loop-refine | clear-winner: "one line". Rejected: done check, labels, time or a person/agent mark; agents add those on focus |
| D5 | Missing visibility on the new route | closed | Refused with 400 (route A) | loop-plan | clear-winner. Rejected: falling back to the store's public default, which could publish a personal task by accident |
| D6 | Form location | closed | Page-only UI in `src/pages/goal-tree/` | loop-plan | Mechanism. `goal-tree/components` is at its 10-file limit; same as the filter bar |

## Open

| id | topic | status | options briefly | blocked phase |
|----|-------|--------|-----------------|---------------|
| D1 | Who saves the line | open | A: the app saves it (reverses "Read-only by design", `goal-tree` README) / B: it opens Claude, which adds it through MCP | build |
| D2 | Visibility preselected in the line | open | Private, with a switch to public (recommended) / Public, with a switch to private / No preselection, pick each time. Recorded: "public by default" (owner, 2026-11-23) | build |
