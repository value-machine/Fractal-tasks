# Decisions — instant-open

Job: `temp_job_instant-open`
Updated: 2026-12-27

## Closed

| id | topic | status | choice | source | notes |
|----|-------|--------|--------|--------|-------|
| D1 | how the wait goes away | closed | show the clicked row's own data while details load | loop-refine | clear-winner; list rows carry the full summary the card shows. Rejected: a faster function or a combined endpoint (needs a deploy, still a round trip); persisting the cache (private data on disk) |
| D2 | fetch on hover or touch | closed | not built | loop-refine | clear-winner; after D1 it only speeds up "More", at one function call per hovered row |
| D3 | details still loading | closed | "More about this task" says it is loading | loop-refine | clear-winner; empty panels would claim a task has no history or relations. Rejected: hiding "More" until loaded (the card jumps) |

## Open

| id | topic | status | options briefly | blocked phase |
|----|-------|--------|-----------------|---------------|
| D4 | top-left arrow on a task | open | back to the list you came from (recommended) / keep "All goals" | build |
