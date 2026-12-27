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
| D5 | how the arrow knows the list | closed | the shared page frame notes the last list shown in this page load | loop-build | clear-winner; covers every link, also in pages other laps are editing. Rejected: router state on each link (easy to miss one, and `MyTasksPage.tsx` was off limits); history back (can leave the app) |
| D6 | the request fails while a known card shows | closed | the error replaces the card, as before | loop-check | clear-winner; an old row must not keep looking live when the task is gone, and the API's errors do not tell gone from offline. Rejected: keep the card and show the error under "More" |

## Open

| id | topic | status | options briefly | blocked phase |
|----|-------|--------|-----------------|---------------|
| none | | | | |
