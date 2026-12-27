# Decisions — instant-open

Job: `temp_job_instant-open`
Updated: 2026-12-27

## Closed

| id | topic | status | choice | source | notes |
|----|-------|--------|--------|--------|-------|
| D1 | how the wait goes away | closed | show the clicked row's own data while details load | loop-refine | clear-winner; list rows carry the full summary the card shows. Rejected: a faster function or a combined endpoint (needs a deploy, still a round trip); persisting the cache (private data on disk) |
| D2 | fetch on hover or touch | closed | not built | loop-refine | clear-winner; after D1 it only speeds up "More", at one function call per hovered row |
| D3 | details still loading | closed | "More about this task" says it is loading | loop-refine | clear-winner; empty panels would claim a task has no history or relations. Rejected: hiding "More" until loaded (the card jumps) |
| D4 | top-left arrow on a task | closed | back to the list the person came from; to all goals when the task was opened directly; its label says where it goes | orchestrator | decided by the orchestrator session, not an owner answer; the owner judges it on the preview. Rejected: keep "All goals" always |

## Open

| id | topic | status | options briefly | blocked phase |
|----|-------|--------|-----------------|---------------|
| none | | | | |
