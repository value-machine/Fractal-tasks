# Decisions — clear-cache

Job: `temp_job_clear-cache`
Updated: 2027-01-01

## Closed

| id | topic | status | choice | source | notes |
|----|-------|--------|--------|--------|-------|
| D1 | how the previous person's data goes | closed | a new query client and remounted views per signed-in person | loop-refine | clear-winner; also covers placeholders, requests in flight, mutations and drawn canvases, for any later query too. Considered: `clear()` on change (mounted views keep their rows), `resetQueries()` (TanStack reuses a showing `keepPreviousData` placeholder), user id in every key (each new query must remember it) |
| D2 | public data at a change of user | closed | goes too, and loads again | loop-refine | clear-winner; the same answers mix public and private rows. Considered: keep public rows |
| D3 | first known user on a page load | closed | not a change: the cache stays | loop-refine | clear-winner; otherwise every page load fetches twice |

## Open

None.
