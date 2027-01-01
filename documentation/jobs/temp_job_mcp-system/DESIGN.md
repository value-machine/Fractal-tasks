# Design: a reusable MCP foundation, and Point At on top of it

Date: 2027-01-01 · Written against v0.44.0 · Evidence: [`RESEARCH.md`](RESEARCH.md) (lessons L1-L9, sources S01-S44) · Tried out in [`PROTOTYPE.md`](PROTOTYPE.md) · Status: **proposal, waiting for the owner**

## The choice of base

| Option                                                   | For                                                                                                                                                   | Against                                                                                                                                                                                                                         | Verdict                            |
| -------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| Refactor in place, no foundation                         | Least work. Dropping the "read first" sentence alone saved 27% of the cost                                                                            | Nothing stops the next tool from forgetting a hint, a limit or a useful error; not reusable, which is what was asked                                                                                                            | Use for the first quick fixes only |
| **Own small module in this repo on the official SDK v2** | The prototype needed about 40 dense lines for it; the rules live in one place and are checked by tests; no framework between us and the specification | We maintain it                                                                                                                                                                                                                  | **Recommended**                    |
| A framework                                              | Ready-made server and login features                                                                                                                  | `fastmcp` 4.33 still builds on SDK v1; `mcp-handler` 2.6 is for Next.js; `xmcp` 1.18 wants React; `mcp-framework` 0.2 is on v1 and zod 3. None supplies what we lack: risk labels, bounded replies, recovery errors, evaluation | No                                 |

**SDK v2 is a new dependency** (`@modelcontextprotocol/server`, Apache-2.0, 2.6.0). It replaces `@modelcontextprotocol/sdk` 1.32.2. v1 will not get the 2026-07-28 specification, and its maintainers promise fixes for "at least six months" after 2026-07-27, so until about 2027-01-27. Claude Code already asks servers for the new revision, VS Code and Gemini CLI do not yet, so both must be served (L9).

## The foundation

Folder: `supabase/functions/_shared/mcpKit/`. It knows nothing about tasks, goals or this app. Five parts:

1. **`defineTool`**: one object per tool: name, title, description, input fields, **effect** (`read`, `add`, `change`, `remove`), `idempotent`, `openWorld`, **`undo`** (the reversing tool, `self`, or why it cannot be undone), `when` (who gets to see it), `aliases`, and the handler. All annotations follow from `effect`, so none can be forgotten (L4).
2. **Replies**: compact JSON in one text block, empty fields left out; `page()` for every list with a page size, a cursor, the total and how many were left out; a hard size guard that says what was cut (L1, L3).
3. **Errors**: `ToolError(what is wrong, next call)`. The reply adds that nothing was changed. Anything unexpected is logged on the server and answered without details (L6).
4. **`serveMcp`**: one fetch handler for both protocol generations, a fresh server per request, JSON replies, allowed origins, no "list changed" promise. The app supplies `authenticate(request)`; handlers get the verified caller as context, never from an argument (L5, L9).
5. **Checks and evaluation**:
   - `checkTools` reads the real `tools/list` and fails on a missing title or hint, a name over 40 characters, a description over 512, instructions over 2,048, a union at the top of a schema, a write without `undo`, or an unreviewed change against the stored snapshot (L4, L8).
   - An evaluation runner: realistic requests, a real model, a seeded local database, grading on end state and on "nothing else changed", repeats, and a task-by-task comparison of two versions (L2). Run by hand; it costs tokens, so not in CI.

**Left out on purpose**, because nothing we found shows a server this size needs it: own tool search, code execution, one general "execute" tool, `outputSchema`, resources and prompts as the only route to anything, server-side confirmation dialogs, sessions, interactive widgets, plug-in registries. Text labels around other people's words may be added, and are never described as protection.

## Our 23 tools

Names stay as they are: agents rarely chose wrongly, and a rename costs every connected agent something.

| Tool                                                                   | Verdict                                  | Why                                                                                                                                                                                               |
| ---------------------------------------------------------------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `read_process`                                                         | Keep, stop ordering it first             | 21,100 characters, read in 101 of 168 runs; without the order all 84 runs still succeeded. Claude's directory also rejects tool descriptions that send the model elsewhere for instructions (S08) |
| `list_roots`                                                           | Keep; add pages and a label filter       | 44,600 characters for 43 goals, and growing with every goal                                                                                                                                       |
| `focus_node`                                                           | Keep; trim siblings and events           | The workhorse; about 3,600 characters                                                                                                                                                             |
| `next_tasks`                                                           | Keep; short lines, pages                 | Works                                                                                                                                                                                             |
| `search_nodes`                                                         | Keep; fix matching, short lines          | Finds nothing for ordinary phrases; caused duplicates                                                                                                                                             |
| `my_tasks`                                                             | Keep; one short list with pages          | Returns the same tasks up to three times                                                                                                                                                          |
| `review_stats`                                                         | **Drop from the list**, keep answering   | Measures the process, for its makers; `next_tasks` with kind `review` answers the everyday question; the website API keeps the numbers                                                            |
| `create_root`, `split_node`, `mark_leaf`, `update_node`, `adopt_roots` | Keep; shorter definitions, short replies | Among the largest definitions; never confused with each other                                                                                                                                     |
| `claim_node`, `release_node`                                           | Keep                                     | Small, opposite, clear                                                                                                                                                                            |
| `report`, `mark_overtaken`                                             | Keep apart                               | Could merge, which would save about 200 tokens; agents never mixed them up, so there is no reason                                                                                                 |
| `review_split`, `relate_nodes`                                         | Keep                                     | The long list of relation meanings moves into one sentence                                                                                                                                        |
| `unrelate_nodes`                                                       | Keep; answer what was removed            | Answers `[]`                                                                                                                                                                                      |
| `set_visibility`                                                       | Keep; marked as destructive              | Private to public is the way out for private text                                                                                                                                                 |
| `give_feedback`, `list_feedback`                                       | Keep                                     | Clear                                                                                                                                                                                             |
| `update_feedback`                                                      | **Show to maintainers only**             | Nobody else can use it; the specification allows a list that depends on the caller's rights                                                                                                       |
| `actor` on 15 tools                                                    | **Drop**, keep accepting                 | Costs text on 15 tools and causes the two access defects. The label comes from the connection instead                                                                                             |

An ordinary person's agent then sees 21 tools instead of 23.

**For agents already connected:** every name keeps working. New input fields are optional. `actor` is accepted and ignored. What does change is the shape of some replies (`my_tasks`, `list_roots`, `search_nodes`), which models read as text; no code of ours reads those replies, because the website uses its own API.

## Slices, one PR each

| #   | Slice                                                                                                                          | Size | Waits for                |
| --- | ------------------------------------------------------------------------------------------------------------------------------ | ---- | ------------------------ |
| 1   | The MCP creation skill, `meta-build-mcp`, tested with and without: [`SKILL_TEST.md`](SKILL_TEST.md)                            | M    | the go                   |
| 2   | Quick fixes: search that falls back to some of the words, and no more "read the process first"                                 | S    | the two running laps     |
| 3   | The foundation on SDK v2 with its checks and the evaluation runner; no live change                                             | M    | the go on the dependency |
| 4   | Point At's tools move onto it; both protocol generations served                                                                | M    | 2, 3                     |
| 5   | Rights by account instead of by label: claims, reports and reviews (adds the account to the event log)                         | S    | 4 and an owner choice    |
| 6   | Login: accept only tokens issued to an agent connection or personal agent tokens, allowed origins, a limit on calls per person | S    | 4                        |

Slice 4 is accepted when the evaluation shows success no lower than the baseline, no unexpected writes, and result text at least 70% smaller on the same tasks, plus one manual check in claude.ai and Claude Code.

## Choices for the owner

1. **The design and the new dependency** (SDK v2 replacing v1). Recommended: yes.
2. **Process rule "Agents read this document first"** (`documentation/DOC_POINT_AT_PROCESS.md` § 8). Recommended: read it before the first split or review, not before every small change. Keeping it costs about a quarter of each task.
3. **May a person's second agent review the first one's split?** The process says "another agent", the vision "someone other than its author", and the label makes it depend on spelling. Recommended: another person, because two agents of one person share that person's view. Consequence: someone working alone gets no accepted reviews.
4. **May an agent make a private goal public?** Recommended: keep it, marked so that clients ask first. Stricter: only on the website, so a planted text can never talk an agent into it.
