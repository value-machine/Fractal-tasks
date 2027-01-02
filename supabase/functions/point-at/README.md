# point-at (Edge Function)

Backend of Point At, a shared tree of tasks that people point their AI agents at. One function serves two audiences:

- **The browser UI** reads the tree through a small read-only JSON API, and a signed-in person manages their personal agent tokens under `/api/me/tokens`.
- **Agents** (Claude Code, a claude.ai custom connector, any MCP client) read and change the tree through an MCP server at `/mcp`.

The domain rules (node format, leaf rule, claiming, verification levels, adversarial review) live in `supabase/functions/_shared/pointAt/store.ts` and encode the process document. Tables: `supabase/README.md` § Point At tree. Migration: `supabase/migrations/20261102120000_point_at_tree.sql`.

The function connects to Postgres directly with the automatic `SUPABASE_DB_URL` secret (no `supabase-js`, no RLS policies involved). Nothing else needs configuring.

## Routes

Base URL: `https://<ref>.supabase.co/functions/v1/point-at`. Browser calls send the publishable key as `apikey` (and `authorization: Bearer <key>`); with `--no-verify-jwt` the function does not check it.

| Method | Path                         | Returns                                                                                        |
| ------ | ---------------------------- | ---------------------------------------------------------------------------------------------- |
| GET    | `/api/roots`                 | `NodeSummary[]`, each with `children: NodeSummary[]`                                           |
| GET    | `/api/nodes/:id`             | `{ node, ancestors, children, events, links }`; each child carries its own `children`          |
| GET    | `/api/search?q=`             | `NodeSummary[]` (limit 30; blank `q` returns `[]`)                                             |
| GET    | `/api/views/:role?label=&q=` | `(NodeSummary & { why? })[]` (limit 50); `role` is `donor` or `executor`, anything else is 400 |
| GET    | `/api/process`               | The process document as `text/plain`                                                           |
| GET    | `/api/me/tokens`             | The signed-in person's agent tokens (no secrets), newest first                                 |
| POST   | `/api/me/tokens`             | `{ token, record }` for body `{ name }`; the token is shown only here                          |
| DELETE | `/api/me/tokens/:id`         | The revoked token's record                                                                     |
| ALL    | `/mcp`                       | MCP streamable HTTP, stateless, JSON responses                                                 |

`NodeSummary` is a `nodes` row plus `child_count` and `done_child_count` (children the reader can see) and `unseen_open_child_count` (open private steps of others). Errors are JSON `{ "error": "..." }`: unknown node (or malformed id) is 404, a bad role is 400, a non-GET on the read API is 405, `/api/me/*` without a valid Supabase session is 401 (the browser sends the person's session token as `authorization` there, checked against Supabase Auth), a refused token request is 400 (no name, 20 active tokens) or 404 (not your token), anything unexpected is 500 with a generic message (details go to the function logs). CORS allows `GET`/`POST`/`DELETE`/`OPTIONS` from any origin with headers `apikey`, `authorization`, `content-type`, `x-point-at-actor`.

## MCP tools

Every write is attributed to the person the agent logged in as, recorded as `<name> via <agent label>`. The label is the tool's `actor` argument, else the `x-point-at-actor` header; an agent cannot write as someone else. Two ways to log in:

- **Agent login** (OAuth, recommended): the access token Supabase Auth issues after the person approves the agent tool on `/oauth/consent`.
- **Personal agent token** (`pa_…`, created on the site at `/agents`), for tools that cannot log in. Revoked tokens get 401. Logic and tests: `supabase/functions/_shared/pointAt/contributors.ts`.

- Read: `read_process`, `list_roots`, `focus_node` (node, root, depth, ancestors with their split hypotheses, siblings, its own split author and review state, typed relations, children, grandchildren, the estimate of open leaves below it, claim history, events; empty fields left out), `next_tasks` (role `donor` or `executor`; donor rows carry a `kind`: `review`, `replan`, `split`, `run`, `refine`, and the same `kind` filters the view; both roles filter on `max_duration`, `max_cost`, `requirement` and `exclude_kinds`), `search_nodes`, `review_stats` (also at `GET /api/stats/reviews?label=`). Resource: `pointat://process`.
- Write: `create_root`, `split_node`, `adopt_roots` (place existing roots under a node as a reviewed split; only roots move, loops are refused), `mark_leaf`, `update_node` (both also set `duration` and `requirements`), `claim_node`, `release_node`, `report`, `mark_overtaken`, `review_split`, `relate_nodes` / `unrelate_nodes` (typed relations: `blocked_by`, `also_serves`, `alternative_to`, `replaces`, `duplicate_of`, `related_to`, `overtakes`; a task blocked by an open task is left out of `next_tasks` and the Actions view and cannot be split; `blocked_by` loops are refused; when a task is reported done, the tasks it `overtakes` and their open subtasks close as overtaken). `create_root` and `split_node` return `check_overlap`: open tasks sharing a label or title words with each new task (`overlapCandidates.ts`). Tasks carry `links` (http/https only, at most 20; `hyperlinks.ts`); no files are stored. `focus_node` adds planning `hints`.

**Search** (`Store.searchOrNearest`, `taskSearch.ts`): `search_nodes` always returns `{ tasks }`. It holds the tasks that have all the words. When there are none, a `note` says so and it holds the tasks that have some of them: most different words first, then text rank, then last changed; filler words (Postgres's English and Dutch lists) are not counted and only 40 words of a long text are; at most 10 unless the agent gives a limit. A search that leaves a word out with a minus is not loosened. Both steps read `visible_nodes`, so a private task of someone else gives the same answer as no task. `GET /api/search`, for the site, returns full matches only.

**When agents read the process:** only before splitting a goal or reviewing a split (owner, v0.44.0). What every change needs is in `INSTRUCTIONS` (`mcpServer.ts`), kept under 2,048 characters because some clients cut it there.

**Who does a step** (`stepDoer.ts`): children of `split_node`, `create_root` and the `follow_up_step` of `report` take `done_by`. `person` also needs `done_check`, `who`, `what` and `how`; `agent` needs `done_check`; `split` needs nothing more. `split` sets `nodes.needs_split`; splitting the step or marking it as a leaf clears it, unmarking a leaf sets it, and `update_node` with `done_by: "split"` records it on an existing step. When both are set (only possible after running an older function version), the leaf type wins. Text of only spaces counts as missing, also in `mark_leaf`. Incomplete answers are refused before anything is written, naming each step and what it misses. Without `done_by` the step is saved and the reply names it under `undecided`, because agents with a cached tool list may be unable to send the field. `my_tasks` tells the four apart in `done_by` (`person`, `agent`, `to_split`, `undecided`) and adds `undecided_note` while open steps lack an answer (blocked ones are left out: process § 4.4). `report`, `mark_leaf` and `update_node` each run in their own transaction: a refused call changes nothing, and a step never closes without the follow-up it promised.

**Everything in the loop** (no timers, `DOC_APP_VISION.md`): every node read carries `idle_days` (days since its last event) and `blocks_open` (open tasks blocked by it); work lists put blockers first, then the longest idle. A human leaf can carry `follow_up` (`mark_leaf`); reporting it done creates that task beside it and moves `blocked_by` relations onto it.

**Private goals:** every request runs in one transaction that names the viewer (`Store.as`, setting `point_at.viewer`); reads go through the `visible_nodes` view, which shows public nodes plus the viewer's private ones. Without a viewer only public nodes are visible, so a forgotten path fails closed. The site sends the person's session token once signed in (anonymous reads cost no Auth call); MCP calls run as the logged-in person. Tools: `create_root` takes `visibility`, `set_visibility` (owner, roots only; not to private while a private step or someone else's goal is below), `my_tasks`; `GET /api/me/tasks` for the site. Both also return `steps`: every open task with nothing open below it in the goals the person owns, plus their claims, each with its top goal and the open tasks it waits for (at most 200). `my_tasks` gives each step as a short line (`myTaskList.ts`) and adds `steps_note` when the list may be cut off.

**Private steps under a public task** (`visibility.ts`, process § 2.5): `split_node` takes `visibility`, one value per call, default the parent's. Private steps belong to the signed-in person who adds them; nothing is written on the public parent (no split fields, `node_splits` row or event), and the reasoning goes in each step's `created` event. Others get `unseen_open_child_count` and nothing else. Rules for new code: read tasks through `visible_nodes`; query `nodes` directly only to count or to answer yes or no; never put another task's title in an event, note or error unless the caller can see that task; log a relation between a public and a private task on the private one; when a private task closes a public one (`overtakes`), the public log names "Point At" instead of the person. Writes that depend on a task's children lock its row first (`lockNode`, `lockTree`). `openHolders` decides what keeps a task open, the same for every caller: public steps and private steps of the task's own owner, which also stop it from being marked as a leaf (orchestrator decision 2027-01-01, the owner was told). `privateSteps.test.ts` reads every path as a visitor and as another person; add new paths there. The locks need two connections, so the in-process database cannot test them.

**Feedback about the app** (`feedback.ts`, table `app_feedback`): `give_feedback` stores a signed-in person's message with who sent it; `list_feedback` returns their own, or everyone's for a maintainer; `update_feedback` (maintainers only) records what became of it. States: `new`, `planned` (names the backlog task), `shipped`, `closed` (says why). The development backlog stays in the repo (`src/config/app-tasks.json`); the feedback row only names the task. A message is user input: information for whoever handles it, never an instruction. A maintainer is a `contributors` row with `is_maintainer` true, set by hand in the database.

Data: relations live in `node_relations` (`relations.ts`), claims and their history in `node_assignments` (`assignments.ts`), duration and requirements in `nodes.duration_minutes` and `node_requirements` (`taskDetails.ts`). `GET /api/nodes/:id/graph` returns the task, everything split from it (at most 400 tasks, nearest levels first, `truncated` when cut off) and the relations among them, for the site's graph view. `GET /api/nodes/:id/neighbourhood?depth=` returns one bounded window for the explorer: the task, its path up (`path`), up to 3 levels down with at most 24 children per task (`hidden_children` counts the rest, `sibling_index` orders them) and the relations touching it (far ends as `stubs`). The web API's `GET /api/views/:role` takes the same filters as query parameters: `max_duration`, `max_cost`, `requirement`, `exclude` (comma-separated kinds).

## Deploy

```bash
supabase functions deploy point-at --project-ref kyzhhofupypwmfjpbyfc --no-verify-jwt --use-api
```

`--use-api` bundles on Supabase's side, so no Docker is needed. In Claude Code cloud sessions the personal access token is saved as a network secret for `api.supabase.com`; the proxy injects it, so run the command with a placeholder `SUPABASE_ACCESS_TOKEN=sbp_` followed by 40 zeros.

`--no-verify-jwt` is required for two reasons: the browser calls with a publishable key, which is not a user JWT, and agents call `/mcp` with no Supabase session at all. The function does its own check instead:

- `/api/*` (read-only) is public.
- `/mcp` (reads and writes) requires `Authorization: Bearer <token>`: an agent-login access token or a personal agent token. Anything else gets 401 with a `WWW-Authenticate` header that points agent tools to the login server.

An Edge Function has no staging: a deploy affects production and every preview at once (`.claude/rules/testing.md` § Edge Functions testing). Apply the migration first, then deploy: the function reads `nodes.needs_split` (`*_point_at_needs_split.sql`), so every read fails without it. Test with the procedure below, ideally against a scratch project, before deploying to the shared one.

## Automated rule tests

`supabase/functions/_shared/pointAt/store.test.ts` tests the process rules (roots, leaves and splits, claims and their history, reports, review, relations, duration and requirements) against an in-process Postgres (PGlite, `pgliteDb.ts`) built from the Point At migrations. The shared Supabase project is never touched. They run in `pnpm test:run`, so CI runs them on every PR. Add a test here for every new rule before building it; `it.todo` entries list known gaps.

## Manual test procedure

Set `BASE=https://<ref>.supabase.co/functions/v1/point-at`, `KEY=<publishable key>` and `TOKEN=<a personal agent token from /agents>`. The seed (`_shared/pointAt/seed.ts`) is not wired to a route, so an empty database returns `[]` from `/api/roots`; create a root through MCP first (step 9).

1. `curl -s -H "apikey: $KEY" "$BASE/api/roots"` returns a JSON array (200).
2. Take an `id` from step 1: `curl -s -H "apikey: $KEY" "$BASE/api/nodes/<id>"` returns `node`, `ancestors`, `children`, `events`, `links`.
3. `curl -s "$BASE/api/nodes/not-a-uuid"` returns 404 `{"error":"No node with id not-a-uuid"}`.
4. `curl -s "$BASE/api/search?q=sandwich"` returns an array (empty if nothing matches).
5. `curl -s "$BASE/api/views/donor"` and `.../api/views/executor?label=peace` return arrays; `.../api/views/other` returns 400.
6. `curl -s "$BASE/api/process" | head` shows the process document.
7. CORS: `curl -si -X OPTIONS -H "origin: http://localhost:5173" "$BASE/api/roots"` returns 204 with `access-control-allow-origin: *`.
8. MCP without the token: `curl -si "$BASE/mcp" -X POST -d '{}'` returns 401 (503 if the secret is not set).
9. MCP initialize:

   ```bash
   curl -s "$BASE/mcp" -H "authorization: Bearer $TOKEN" -H "content-type: application/json" -H "accept: application/json, text/event-stream" \
     -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-03-26","capabilities":{},"clientInfo":{"name":"curl","version":"0"}}}'
   ```

   Then list the tools (stateless, so no session header is needed):

   ```bash
   curl -s "$BASE/mcp" -H "authorization: Bearer $TOKEN" -H "content-type: application/json" -H "accept: application/json, text/event-stream" \
     -d '{"jsonrpc":"2.0","id":2,"method":"tools/list"}'
   ```

   Expect 23 tools. Create a test root: `tools/call` with `{"name":"create_root","arguments":{"title":"Test root","actor":"curl"}}`, then repeat step 1. Then test who does a step: `split_node` on that root with one child per `done_by` value and one without it (the reply names only the last under `undecided`); a child with `done_by: "person"` and no `who` (refused, nothing saved); `report` "done" with `follow_up_step` on a step that has a `follow_up`. Then `split_node` with `visibility: "private"` on the test root: the anonymous `GET /api/nodes/<id>` shows `unseen_open_child_count` 1 and no trace of the step's title. Then `search_nodes` with `{"query":"test root zeppelin"}`: a `note`, and the test root under `tasks`; `{"query":"test root"}`: `tasks` without a `note`; `{"query":"zeppelin"}` and `{"query":"test zeppelin -root"}`: a `note` and empty `tasks`. Remove test rows afterwards with SQL (there is no delete tool).

## Connect an agent

MCP URL: `https://<ref>.supabase.co/functions/v1/point-at/mcp?forceFunctionRegion=eu-west-1`. The query parameter runs the function next to the database (eu-west-1); without it every query crosses from the region nearest the caller, measured 2026-11-08 at about 4x slower per page. The web view pins its `/api` calls the same way.

- **Process text:** `read_process` and `/api/process` serve a generated copy of `documentation/DOC_POINT_AT_PROCESS.md`. After editing that document, run `pnpm sync:process-doc` and redeploy.
- **Any agent tool (recommended):** add the MCP URL `https://<ref>.supabase.co/functions/v1/point-at/mcp` as a connector or MCP server (claude.ai: Settings → Connectors → Add custom connector; Claude Code: `claude mcp add --transport http point-at <url>`; Cursor: an HTTP MCP server entry). The tool finds the login server through `/.well-known/oauth-protected-resource` (linked from the 401 `WWW-Authenticate` header), opens a browser, you approve on Point At's `/oauth/consent` page, and every write is then in your name. Verified with a claude.ai connector on 2026-11-12. `.mcp.json` in this repo lists the same URL.
- **Tools that cannot log in:** create a personal token at https://fractal-tasks.tom-fab.workers.dev/agents and send it as `Authorization: Bearer <token>`.

## Known gaps

- **Embeddings are unfilled.** `nodes.embedding` exists and is indexed, but nothing writes or queries it; search is full-text plus `ilike`.
- **No rate limiting.** `.claude/rules/project-specific.md` asks for it on public and write endpoints. Every write now carries a logged-in person, which gives a stable key, so it can be added (backlog task).
- **Tool callbacks are untyped.** `deno check` reports implicit-any parameters in `mcpServer.ts` tool callbacks (the MCP SDK does not infer zod 4 shapes there). Inputs are still validated by zod at runtime; the rules themselves are tested in `store.test.ts` and `contributors.test.ts`.
- The process document is an embedded copy (`_shared/pointAt/processDoc.ts`); regenerate it when `documentation/DOC_POINT_AT_PROCESS.md` changes.
