# Decisions — Add a task from the app

Job: `temp_job_quick-add`
Updated: 2026-12-27

## Closed

| id | topic | status | choice | source | notes |
|----|-------|--------|--------|--------|-------|
| D1 | Who saves the line | closed | The line opens the person's agent platform, which adds it through MCP | owner (relayed by the orchestrator) | "Oh read only is ok then i think. We keep the rules for now." Rejected: the app saves it, the first write from the website |
| D2 | Visibility in the prompt | closed | Private preselected, with a switch to public | orchestrator | Settled by the orchestrator, not the owner, who was told. Differs from "public by default" (owner, 2026-11-23) for this entry point only. Why: public can't really be undone, private can be opened later. The agent states the visibility back. Rejected: public preselected; no preselection; reading it from the line, where a word like "public" in a title could publish it |
| D3 | Where the line lands | closed | A new root goal | loop-refine | clear-winner. Rejected: under an existing goal, which is a split and needs a hypothesis (process § 6); a separate inbox, which is a second place for tasks |
| D4 | Fields | closed | Title and visibility only | loop-refine | clear-winner: "one line". Rejected: done check, labels, time or a person/agent mark; agents add those on focus |
| D5 | Missing visibility on the new route | dropped | n/a: no new route | loop-plan | Route A only |
| D6 | Form location | closed | `NewTaskLine` in `agent-context` | loop-build | Mechanism: it belongs to the hand-off (prompt, platform, button). Rejected: inside `MyTasksPage.tsx` (planned, but the page only composes); `goal-tree/components` is at its 10-file limit |
| D8 | How much shows | closed | Only the field; switch, button and privacy line once 3 characters are typed | orchestrator (from the owner's "less text") | Rejected: everything always visible; a button that opens a form, which is one more tap |
| D7 | A private line in the link | closed | The typed line goes into the link, also when private | loop-build | Exception to "A private task's title never goes into the link" (`agent-context` README): a new task has no id to send instead, and the owner chose the prefilled line (D1). Accepted by the orchestrator for now, who tells the owner at the test; conditions: a note when private is chosen, "Copy prompt" at hand; the text stays in the field. Rejected: opening an empty chat and pasting the copied prompt, which is an extra step on a phone |

## Open

None.
