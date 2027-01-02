# Decisions — who-does-it

Job: `temp_job_who-does-it`
Updated: 2027-01-01

## Closed

| id  | topic                            | status | choice                                                                              | source      | notes                                                                                                                                                                               |
| --- | -------------------------------- | ------ | ----------------------------------------------------------------------------------- | ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1  | How a new step says who does it  | closed | One field `done_by`: `person`, `agent` or `split`, with the leaf fields beside it   | loop-refine | clear-winner: one call, same words as `my_tasks`. Considered: a `mark_leaf` call per child; a nested leaf object                                                                    |
| D3  | A call without `done_by`         | closed | Accepted; the step stays undecided and the reply names it and what to do            | loop-refine | clear-winner on "a helpful answer, not a broken tool": an agent with a cached tool list may be unable to send the field. Considered: refuse the split. Reported to the orchestrator |
| D4  | Who does a follow-up             | closed | Said when the leaf is reported done                                                 | loop-refine | clear-winner: the outcome is known then, and nothing extra is stored. Considered: said in `mark_leaf` and stored on the leaf                                                        |
| D5  | Undecided steps on My tasks      | closed | Stay in the "for your agent" fold, worded apart from steps to split                 | loop-refine | clear-winner: keeps action-first D2 and D7. Considered: a third fold; on the opening list                                                                                           |
| D2  | Where "still to split" is stored | closed | Column `nodes.needs_split`, false by default, by migration                          | owner       | Owner in this session, 2027-01-01: "Yeah, sure." Considered: a fixed sentence in the event log                                                                                      |
| D6  | A step both to split and a leaf  | closed | Kept apart in the code; a leaf type wins when read                                  | loop-plan   | clear-winner: the previous function version keeps working after a rollback. Considered: a database check constraint                                                                 |
| D7  | Empty leaf fields                | closed | Text of only spaces counts as missing, also in `mark_leaf`                          | loop-build  | clear-winner: one rule for both ways in. Considered: only for new steps                                                                                                             |
| D8  | Who answers for a new step       | closed | The agent that creates it; the person confirms only for steps already on their list | loop-check  | clear-winner: the same freedom as marking a leaf. Considered: ask the person for every new step                                                                                     |

## Open

None.
