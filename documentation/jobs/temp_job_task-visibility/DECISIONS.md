# Decisions: Private or public for every task

Job: `temp_job_task-visibility`
Updated: 2027-01-01

## Closed

| id | topic | status | choice | source | notes |
|----|-------|--------|--------|--------|-------|
| D1 | Root-only rule of 2026-11-23 | closed | Replaced: visibility is a flag on any task; public stays the default for new goals | owner (2027-01-01, via orchestrator) | Mixed trees show a nameless "Private step" where a private task has public steps below it |
| D2 | Who owns a new step | closed | A public step copies its parent's owner, as now; a private step belongs to the signed-in person who adds it | loop-plan | clear-winner. Considered: always the maker (public steps others add would leave the goal owner's My tasks) |
| D3 | Visibility of a new step | closed | Same as its parent unless stated | loop-plan | clear-winner: under a private task, forgetting the flag shows less. Considered: always public |
| D4 | Mixed steps in one split | closed | One visibility per `split_node` call; a second call adds the others | loop-plan | clear-winner: one hypothesis covers one call, and its reader must be allowed to see all of it. Considered: a flag per child |
| D5 | Where the reasoning of private steps under a public task lives | closed | In the log of each private step; nothing is written on the public parent | loop-plan | clear-winner: a reader that forgets a filter cannot reach it, and no schema change. Considered: a private marker on `node_splits` |
| D6 | System-written log lines | closed | They never name another task; the tree and the relations, filtered per viewer, do | loop-plan | clear-winner: also holds when a task turns private later. Considered: resolving ids to titles when read |
| D7 | A relation between a public and a private task | closed | Logged on the private one only | loop-plan | clear-winner. Considered: a nameless line on the public one |
| D8 | Automatic closing ("overtakes") across visibility | closed | A person's action never changes or returns a task they cannot see | loop-plan | clear-winner. Considered: closing it silently, as now |
| D9 | A public task with someone's open private step | closed | Only open private steps of the task's own owner keep it from being reported done; someone else's do not, and others then see the count on the closed task. A task without an owner is held by no private step | orchestrator (2027-01-01; the owner was told) | Why: a stranger must not hold a goal open, and judgement stays with the people whose goal it is (vision). Considered: every private step holds it; none does |
| D10 | Private titles in old public log lines | closed | No cleanup, so slice 1 has no migration | orchestrator (2027-01-01) | Read-only count on the live database: no relation between a private and a public task, no public line or task with a private title. Considered: a one-time cleanup |
| D15 | Marking a public task as a leaf while it has hidden private steps | closed | Follows D9: only hidden steps of the task's owner refuse it | loop-plan | clear-winner. Considered: any hidden step refuses it, which lets a stranger block it |

## Open

| id | topic | status | options briefly | blocked phase |
|----|-------|--------|-----------------|---------------|
| D11 | Placeholder for a private goal on the home page | open | A (recommended) show "Private goal" only when it has public steps / B list its public steps as goals | slice 2 |
| D12 | One placeholder per hidden level, or one for a whole hidden stretch | open | A (recommended) per level / B merged, hides the depth, rewrites parent ids in every read | slice 2 |
| D13 | What a switch does to the steps below | open | A (recommended) to private: also the steps below that the person owns; to public: this task only; both can be overridden / B this task only, both ways | slice 3 |
| D14 | Making a task private after others worked on it | open | A (recommended) refused for tasks another person holds or finished; those stay public / B allowed, they lose sight of it | slice 3 |

## Log

- 2027-01-01: D1 closed by the owner; D2 to D8 closed via loop-plan (clear-winner); D9 to D14 sent to the orchestrator
- 2027-01-01: D9 and D10 closed by the orchestrator; D15 closed via loop-plan (clear-winner); D11 to D14 wait for slices 2 and 3
