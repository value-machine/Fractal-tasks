# Decisions — mcp-search

Job: `temp_job_mcp-search`
Updated: 2027-01-02

## Closed

| id  | topic                                        | status | choice                                                                        | source                               | notes                                                                                                                                                                                           |
| --- | -------------------------------------------- | ------ | ----------------------------------------------------------------------------- | ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1  | When partial matches appear                  | closed | Only when no task has all the words                                           | loop-refine                          | clear-winner: keeps a good answer short. considered: always add partial matches below the full ones                                                                                             |
| D2  | What "best first" means                      | closed | Most different query words first, then Postgres text rank, then last changed  | loop-refine                          | clear-winner: explainable and needs no index. considered: text rank alone, weighting rare words                                                                                                 |
| D3  | The site's own search                        | closed | Unchanged                                                                     | loop-refine                          | clear-winner: the task is the agents' tool, and the page would need its own line saying the match is partial. considered: one behavior for both                                                 |
| D4  | Shape of the search reply                    | closed | Always `{ tasks }`, with a `note` when not every word matched                 | orchestrator (2027-01-02)            | One shape is easier for agents, and nothing of ours reads the reply. considered: the old bare list when all words match                                                                         |
| D5  | Filler words ("the", "voor")                 | closed | Left out of the fallback with Postgres's own English and Dutch lists          | loop-plan                            | clear-winner: no list to maintain. considered: a minimum word length, an own list. Accepted cost: a few words that are filler in one language and meaningful in the other ("door") do not count |
| D6  | Number of partial matches                    | closed | 10 unless the agent gives a limit                                             | loop-plan                            | clear-winner: replies must get smaller, and the best come first. considered: 20 as for full matches                                                                                             |
| D7  | A search that leaves a word out with a minus | closed | Not loosened; the note says so                                                | loop-build                           | clear-winner: loosening would bring back what the agent left out. considered: loosening the other words and still leaving that one out                                                          |
| D8  | A very long query                            | closed | At most 40 words count in the fallback                                        | loop-check                           | clear-winner: cost grows with words times matching tasks. considered: refusing long queries                                                                                                     |
| D9  | When agents read the whole process document  | closed | Only before splitting a goal or reviewing a split                             | owner (2027-01-02, via orchestrator) | considered: before every change, as until now                                                                                                                                                   |
| D10 | The instructions sent on connecting          | closed | Shortened to under 2,048 characters, with claiming and reporting near the top | loop-build                           | clear-winner: small changes now rest on this text, and some clients cut it there, which dropped the lines on claiming and feedback. considered: only changing the one line                      |

## Log

- 2027-01-02 — D1–D4 closed via loop-refine (clear-winner); D5–D6 via loop-plan (clear-winner)
- 2027-01-02 — D7 closed via loop-build, D8 via loop-check (clear-winner)
- 2027-01-02 — D4 changed and D9 added on the orchestrator's message; D10 via loop-build (clear-winner)
