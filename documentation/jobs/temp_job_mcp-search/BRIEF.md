# Brief — MCP: search that finds ordinary phrases

Task: MCP: search that finds ordinary phrases · Lap: temp_job_mcp-search · Harness: v0.44.0

## Problem

An agent that searches with an ordinary phrase gets an empty list when one word does not match, concludes that the task does not exist, and creates a duplicate.

## Research

```text
Research: search_nodes on ordinary phrases (2027-01-02)
Rung reached: 2, because the reply's reader (the agent) and a second caller (the site) share the code
Kind: defect (decided change: fall back to some of the words, best first)
The thing: one query, one list of tasks; the agent decides from it whether work already exists
Today's route: search_nodes → Store.search → all words (websearch_to_tsquery) or the whole phrase inside the title → []
What exists: Store.search (store.ts); an OR query over title words for check_overlap (overlapCandidates.ts); the visible_nodes view
Cause or need: websearch_to_tsquery joins words with AND; 44 of 187 measured searches came back empty, some of them rightly (temp_job_mcp-system/RESEARCH.md)
Looked at: store.ts, mcpServer.ts, overlapCandidates.ts, visibility.ts, index.ts, GoalSearchPage.tsx, the first point_at migration
Not looked at: the live tree (not needed, and not ours to change)
Assumptions: none
Could not find: none
```

## Success check

With a task "Ask the school board for permission", `search_nodes` for "school board solar panels permission" returns that task first, above tasks sharing fewer words, with a note that not every word matched; a private task of someone else never appears, for a visitor or for another person.

## Owner test

app — after the function is deployed: ask a connected agent to search Point At for a phrase of which only some words occur in an existing task. In the site preview only the caption of the process text on `/agents/context` changes.

## In scope

- When no task has all the words, `search_nodes` answers with tasks that have some of them, those with the most words first, and says so.
- When no task has any of the words, it says so instead of a bare empty list.
- The tool's description tells the agent this.
- Agents read the whole process document only before splitting a goal or reviewing a split (added 2027-01-02 on the owner's decision, D9): the instructions, the tool descriptions, the process text and its generated copy, and the site's caption. The short instructions hold what small changes need.

## Out of scope

- Will NOT do: word endings, typos or meaning ("panel" for "panels") — deferred (backlog: semantic search)
- Will NOT do: short lines and pages in search replies — deferred (outcome `mcp-system`, slice 4)
- Will NOT touch: the site's search page and `GET /api/search` — stays unchanged
- Will NOT touch: tool names, the database schema, `check_overlap`

## Edges

| Feature area                                                                      | Loop today                                                                                    | Hook point                                                                                                                                                  | Ride / new                       |
| --------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| Point At store (`supabase/functions/_shared/pointAt/store.ts`)                    | `Store.search` returns tasks with all words, or the phrase in the title, from `visible_nodes` | new `Store.searchOrNearest` beside it; the SQL in new `taskSearch.ts`                                                                                       | ride — same summaries, same view |
| Point At MCP tools (`supabase/functions/_shared/pointAt/mcpServer.ts`)            | `search_nodes` returns `Store.search` as a JSON list                                          | the `search_nodes` handler and description; `INSTRUCTIONS`, and the descriptions that point to `read_process` or hold a rule that only the process text had | ride                             |
| Function docs (`supabase/functions/point-at/README.md`)                           | names `search_nodes` in the list of read tools                                                | § MCP tools, § Manual test procedure                                                                                                                        | ride                             |
| Process text (`documentation/DOC_POINT_AT_PROCESS.md`, generated `processDoc.ts`) | § 8 says agents read it first                                                                 | § 8 and the change log                                                                                                                                      | ride                             |
| Agent context page (`src/features/agent-context/`)                                | caption says the document is read first                                                       | the caption and README line                                                                                                                                 | ride                             |

Overrun rule (skill-loop D51): a diff that touches a feature area **not** in this table stops the lap.

## Foundation signals

- F3 · `supabase/functions/_shared/pointAt/store.ts` · 1,493 lines, changed in 10 of the last 25 commits on `main` → Foundation task at ship (this lap puts its SQL in a new file)
- Absorbed: none

## Size

S — one feature area and a caption in its direct neighbor, plus tests; no migration, no package.
Cut into laps: none (already the first slice of `mcp-system`)

## Decisions

DECISIONS.md rows D1–D10; no conflict with a recorded decision.
Claim check: 9 confirmed · 1 refuted (corrected) · 0 unverifiable

## Plan

Applicable rules: `cloud-functions` (manual deploy, test procedure in the README), `security` (reads through `visible_nodes`), `testing` (colocated, "should … when …"), `code-style` § Naming. Placement: `supabase/functions/_shared/pointAt/taskSearch.ts` beside `overlapCandidates.ts`.

Acceptance test: `supabase/functions/_shared/pointAt/taskSearch.test.ts`

1. Write the failing tests: order, note, nothing found, all words without a note, exclusion, filler words, two other viewers — gate: they fail for the missing method.
2. `taskSearch.ts`: pick the best ids from `visible_nodes`; `Store.searchOrNearest` loads their summaries in that order — gate: acceptance test, `pnpm type-check`.
3. Handler and description in `mcpServer.ts`; README — gate: full tooling gate list.

Performance: ids are picked and cut to the limit before the costly summary columns are read; the `search` index serves the OR query. One extra query, only when the first finds nothing.
