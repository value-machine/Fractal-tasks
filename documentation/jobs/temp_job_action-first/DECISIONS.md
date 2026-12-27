# Decisions — action-first

Job: `temp_job_action-first`
Updated: 2026-12-27

## Closed

| id  | topic                                       | status | choice                                                                                        | source      | notes                                                                                                                                                                                                                                                                 |
| --- | ------------------------------------------- | ------ | --------------------------------------------------------------------------------------------- | ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1  | Where the not-ready steps go                | closed | One closed fold with a count, under the ready list                                            | loop-refine | clear-winner. Rejected: keep the filter with a "Ready" default (four choices stay on screen); a separate page (more than one tap, more code)                                                                                                                          |
| D3  | Grouping of ready steps                     | closed | Flat, no goal headings; the fold keeps groups by goal                                         | loop-refine | clear-winner on the owner's "more text than it needs". Rejected: goal headings (up to 3 lines of text above few lines); goal name on every line. The task page still shows its place. Replaces "grouped by goal" in the goal-tree README                              |
| D4  | Text of a human step on its card            | closed | The text to send or do stays; who, how and what follows go first under "More about this task" | loop-refine | clear-winner: in the live Actions list titles already name who and what. Rejected: keep who and how on the card (long prose, the text the owner objects to); fold the message too (it is the thing to do). Narrows the README line of 2026-12-07 in its own direction |
| D5  | Status on the card                          | closed | Shown only when done or overtaken; "Private" stays; the rest folds                            | loop-refine | clear-winner. Rejected: hide always (a finished task would look open); keep always                                                                                                                                                                                    |
| D6  | Naming the blocker on a blocked task's card | closed | considered, not built                                                                         | loop-refine | The fold on `/me` and "Related goals" name it. Changes the call: the owner opens blocked tasks and doesn't see why they can't act                                                                                                                                     |

## Open

| id  | topic                            | status | options briefly                                                                                | blocked phase |
| --- | -------------------------------- | ------ | ---------------------------------------------------------------------------------------------- | ------------- |
| D2  | Which ready steps open on screen | open   | A: yours first, then your agent's (recommended) / B: only yours, agent steps in their own fold | build         |

## Log

- 2026-12-27 — D1, D3–D6 closed via loop-refine (clear-winner)
- 2026-12-27 — D2 sent to the orchestrator
