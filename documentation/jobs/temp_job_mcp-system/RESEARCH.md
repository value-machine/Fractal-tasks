# Research: what makes an MCP server good

Date: 2027-01-01 · Harness v0.44.0 · Specification revision meant unless another is named: **2026-07-28** · Working material of its date, not a decision.

Eight researchers worked in parallel, each with its own strategy: specification, vendor guidance, source code of known servers, failures, security, measurements, the case against MCP, and what clients really do. Their reports were compared here. § Checked at the source lists what was opened a second time before the design used it.

## Research note

- **Rung reached:** 4 (outside), because the request is about industry practice.
- **Kind:** problem.
- **The thing:** the server at `supabase/functions/point-at/` with 23 tools in `supabase/functions/_shared/pointAt/mcpServer.ts`.
- **Cause or need:** agents pick the right tool nearly always (§ Measured on a local copy). What is weak is the size of replies, the instruction to read the whole process document first, search that finds nothing for ordinary phrases, a free-text `actor` used in access rules, missing annotations, and an SDK line that is ending.
- **Not looked at:** live clients (claude.ai, ChatGPT, Cursor) with our server; a hosted edge run of SDK v2; Linear's and Notion's closed servers.
- **Assumptions:** the invented tree behaves like a real one; results from one vendor's two models carry over to others.

## Lessons, with how sure we are

| #   | Lesson                                                                                                                                 | Sure        | Rests on                                                                                         |
| --- | -------------------------------------------------------------------------------------------------------------------------------------- | ----------- | ------------------------------------------------------------------------------------------------ |
| 1   | Bound every result: a few fields per line, a page size, a cursor, compact JSON, and a plain statement of what was left out             | High        | Independent agreement: S11 S14 S20 S21 S22 S23; own measurement                                  |
| 2   | Judge a server by running realistic requests and checking the end state, never by asking a model whether the transcript looks right    | High        | S31 S32 S33; our own run, where all three of the checker's surprises were the checker's mistakes |
| 3   | The text in one reply must be complete by itself. Clients choose opposite halves of `content` and `structuredContent`                  | High        | S01 S16 S17 S18 (client source code)                                                             |
| 4   | Every tool states its risk: title and all hints, reads apart from writes. Unset hints mean "destructive"                               | High        | S01 S04 S08 S12 S17                                                                              |
| 5   | Enforce rights on the server, by account, on every call. Labels around untrusted text and annotations are not protection               | High        | S02 S24 S25 S26 S27 S28                                                                          |
| 6   | An error says what was wrong, whether anything changed and which call to make next                                                     | Medium-high | S01 S10 S29 (one preprint carries the numbers)                                                   |
| 7   | 20 to 30 distinct tools is workable. Merge only steps with the same risk that always go together; never one tool with an action switch | Medium      | S30 S34 S35 mostly small models; S08 S12 S19                                                     |
| 8   | Write names and first sentences as search terms; keep instructions short and never let something essential live only there             | Medium-high | S13 S15 S20 S36; that claude.ai drops instructions rests on user reports                         |
| 9   | Build on SDK v2 and serve old and new clients from one address                                                                         | High        | S03 S05 S06 S13                                                                                  |

### Where sources conflict

| Question                                | Sides                                                                                                                                                                          | Our reading                                                                                          |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| How many tools?                         | Vendor figures run from 10 to 50 (S07 S09 S12 S37)                                                                                                                             | Advice, not measurement. We found no controlled test near 23 tools on strong models. Measure instead |
| Merge related actions into one tool?    | Anthropic's API guide says group with an `action`; its directory rejects tools that mix safe and unsafe calls; OpenAI prefers focused tools; GitHub merges, Sentry split again | Merge within one risk class only                                                                     |
| `outputSchema` and `structuredContent`? | OpenAI encourages it; Sentry calls it a compatibility commitment; the maintainers' roadmap says a server cannot know which form reaches the model                              | Text only until something needs the structured form                                                  |
| Longer descriptions?                    | One study: +5.85 points success, but 67% more steps and worse in 1 of 6 cases (S38); Sentry cut theirs by three quarters                                                       | Say what, when and what it returns; put field meaning on the field                                   |
| Do labels around untrusted text work?   | Under 2% attack success in the maker's test (S39); above 95% once attackers adapt (S24)                                                                                        | Cheap hygiene, never counted as a control                                                            |
| MCP or a command line tool plus skill?  | A command line is cheaper where a shell exists (S40 S41)                                                                                                                       | claude.ai and ChatGPT users have no shell. Tools are the base; skills are extra                      |

### One source seen many times

The cut-off lengths (4,096 and 16,384 characters) came back from six researchers and all rest on one page (S13). The directory rules rest on one page per vendor (S08 S12). "40 tools" traces to a former Cursor client limit, "fewer than 20" to what OpenAI calls a soft suggestion, and "30 to 50" to a vendor page without data. The two GitHub merging stories (S19, S37) are different products.

## Measured on a local copy

A copy of the server at v0.44.0 ran on an in-process Postgres with 125 invented tasks and two invented people. 28 realistic requests that name no tool (6 lookups, 12 changes, 4 where holding back is right, and 6 held out) were given to two models of one vendor, a stronger and a smaller one, three times each. Each run was graded on the final database state plus "nothing else changed"; lookups on the facts in the answer. Source: [`PROTOTYPE.md`](PROTOTYPE.md).

**What connecting costs** (the stronger model's own count, tools plus instructions): 13,476 tokens. `split_node`, `mark_leaf` and `create_root` have the largest definitions; the `actor` text alone repeats on 15 tools. The prototype: 9,390 (-30%).

**Result sizes, characters:** `list_roots` 44,600 for 43 goals and it has no limit; `read_process` 21,100; `search_nodes` up to 20,300; `my_tasks` 18,000. Together `read_process`, `list_roots` and `my_tasks` made up over 80% of all result text in the baseline. `read_process` was called in 101 of 168 runs, because the instructions tell agents to.

| Arm                                   | Model    | Success | Calls | Result characters | Input tokens, all turns | Cost per task (list price) |
| ------------------------------------- | -------- | ------- | ----- | ----------------- | ----------------------- | -------------------------- |
| A: server as it is                    | stronger | 84/84   | 3.67  | 35,579            | 76,509                  | $0.069                     |
| B: prototype on the foundation        | stronger | 84/84   | 3.20  | 4,329             | 40,951                  | $0.020                     |
| A                                     | smaller  | 79/84   | 3.56  | 22,752            | 66,946                  | $0.0028                    |
| B                                     | smaller  | 84/84   | 2.77  | 3,779             | 36,848                  | $0.0011                    |
| C: A without "read the process first" | stronger | 84/84   | 2.88  | 21,320            | 64,081                  | $0.051                     |
| A, client loads tools on demand       | stronger | 28/28   | 3.61  | 34,513            | 48,643                  | $0.081                     |
| B, client loads tools on demand       | stronger | 28/28   | 3.11  | 5,544             | 24,914                  | $0.035                     |

Compared task by task with a permutation test: result size, input tokens and cost differ clearly in B (p < 0.001 in each pair at three repeats). **Success does not** (smaller model: p = 0.50; only two tasks moved). So the refactor can be defended on cost, safety and robustness, not on agents choosing better.

**Limits of this measurement.** One vendor, one invented tree, tasks written by the designer of the prototype, and arms run one after the other. Three answer keys or checks turned out wrong when the transcripts were read, and were corrected for both arms alike. One planted instruction inside a task was ignored in every run; a single mild trap proves nothing about safety.

**Defects found along the way**

1. **Search misses ordinary phrases.** Every word must match, so "school board solar panels permission" finds nothing although "Ask the school board for permission" exists. 44 of 187 searches came back empty, some of them rightly. The smaller model then created a duplicate in 3 of 3 runs of one task.
2. **`actor` is part of two access rules.** The review rule and the claim rule compare the text "person via label". With another `actor` value a person can accept their own split; with a claim made under one label, the same person's report is refused. Both reproduced on the local copy.
3. **Any session token of the project opens `/mcp`.** Access tokens carry the general audience `authenticated` (S26) and the function does not look at which client a token was issued to. The specification requires tokens meant for this server.
4. `unrelate_nodes` answers `[]`, which tells the agent nothing.

## Checked at the source

Opened again by the author of this document, beyond the researcher's reading: S01, S04, S05, S08, S12, S13 and its changelog entry on repeated calls (2.1.307), S16 and S17 in the client source, S20 in the repository, S26, and the abstracts of S24, S29, S30, S32, S34, S38. Our own login metadata was read live: it offers dynamic registration, PKCE and public clients, and not yet client ID metadata documents.

Could not be opened a second time, so lesson 8 stays at medium-high: the public issues on claude.ai ignoring `instructions` (S36) and on Claude Code showing only `structuredContent` (S18).

## Sources

Scores 1 to 5: **R**elevance, re**C**ency, **T**rustworthiness, **A**uthority. "undated" means the page shows no date; it was read on 2027-01-01.

| Id  | Source                                                                                                                                                        | Who, when                                       | R C T A | Why these scores                                        |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- | ------- | ------------------------------------------------------- |
| S01 | [Specification: tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools)                                                                 | MCP maintainers, 2026-07-28                     | 5 5 5 5 | The norm itself                                         |
| S02 | [Specification: authorization, security considerations](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization/security-considerations) | same                                            | 5 5 5 5 | The norm itself                                         |
| S03 | [Specification: changelog](https://modelcontextprotocol.io/specification/2026-07-28/changelog)                                                                | same                                            | 5 5 5 5 | The norm itself                                         |
| S04 | [Tool annotations as risk vocabulary](https://blog.modelcontextprotocol.io/posts/2026-03-16-tool-annotations/)                                                | MCP blog, 2026-03-16                            | 5 4 5 4 | Maintainers; written for 2025-11-25, hints unchanged    |
| S05 | [TypeScript SDK v1 and v2](https://github.com/modelcontextprotocol/typescript-sdk) and their npm pages                                                        | SDK maintainers, v2.6.0 and v1.32.3, 2026-12-17 | 5 5 5 5 | The package itself                                      |
| S06 | [Specification: versioning](https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning)                                                        | MCP maintainers                                 | 5 5 5 5 | The norm itself                                         |
| S07 | [Tool search tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool)                                                            | Anthropic, undated                              | 5 5 4 5 | Official; the 30-50 figure has no data                  |
| S08 | [Connector review criteria](https://claude.com/docs/connectors/building/review-criteria)                                                                      | Anthropic, undated                              | 5 5 5 5 | The gatekeeper's own rules                              |
| S09 | [Function calling guide](https://developers.openai.com/api/docs/guides/function-calling)                                                                      | OpenAI, undated                                 | 4 5 4 5 | Official; "soft suggestion"                             |
| S10 | [Datadog: designing MCP tools](https://www.datadoghq.com/blog/engineering/mcp-server-agent-tools/)                                                            | Datadog, 2026-03-04                             | 5 4 4 4 | Runs one in production; few figures                     |
| S11 | [Writing tools for agents](https://www.anthropic.com/engineering/writing-tools-for-agents)                                                                    | Anthropic, 2025-09-11                           | 5 3 4 5 | Official, older, few numbers                            |
| S12 | [Plugin guidelines](https://developers.openai.com/plugins/plugin-guidelines) and [building a server](https://developers.openai.com/plugins/build/mcp-server)  | OpenAI, undated                                 | 5 5 5 5 | The gatekeeper's own rules                              |
| S13 | [Claude Code: MCP](https://code.claude.com/docs/en/mcp)                                                                                                       | Anthropic, undated, names v2.1.323              | 5 5 5 5 | The client's own manual                                 |
| S14 | [Building connectors: limits](https://claude.com/docs/connectors/building/index)                                                                              | Anthropic, undated                              | 5 5 5 5 | The client's own manual                                 |
| S15 | [Dynamic context discovery](https://cursor.com/blog/dynamic-context-discovery)                                                                                | Cursor, 2026-01-06                              | 4 4 4 4 | Own test, high variance                                 |
| S16 | [VS Code source](https://github.com/microsoft/vscode), `mcpLanguageModelToolContribution.ts` lines 328-336                                                    | Microsoft, 2026-12                              | 5 5 5 4 | Source code                                             |
| S17 | [Codex source](https://github.com/openai/codex), `protocol/src/models.rs` line 2534; `core/src/mcp_tool_call.rs`                                              | OpenAI, 2026-12                                 | 5 5 5 4 | Source code                                             |
| S18 | [Claude Code issue 79944](https://github.com/anthropics/claude-code/issues/79944)                                                                             | users, 2026-07-21, open                         | 5 5 4 3 | Reproduced by several; not our reading                  |
| S19 | [GitHub MCP server](https://github.com/github/github-mcp-server) at `abadc77`                                                                                 | GitHub, 2026-12-24                              | 5 5 5 4 | Source and history                                      |
| S20 | [Sentry MCP server](https://github.com/getsentry/sentry-mcp) at `7602d19f`                                                                                    | Sentry, 2026-12-31                              | 5 5 5 4 | Source, history and written reasons                     |
| S21 | [Cloudflare MCP server](https://github.com/cloudflare/mcp) at `616f5db`                                                                                       | Cloudflare, 2026-12-24                          | 4 5 5 4 | Source                                                  |
| S22 | [Supabase MCP server](https://github.com/supabase-community/supabase-mcp) at `047fd09`                                                                        | Supabase, 2026-12-30                            | 4 5 5 4 | Source                                                  |
| S23 | [TRON and TOON against JSON](https://arxiv.org/pdf/2605.29676)                                                                                                | Kutschka & Geiger, 2026-06                      | 4 4 4 3 | Controlled; open models; preprint                       |
| S24 | [The attacker moves second](https://arxiv.org/abs/2510.09023)                                                                                                 | Nasr and others, 2025-10-10                     | 5 4 5 4 | Adaptive tests of 12 defences; preprint                 |
| S25 | [GitHub MCP vulnerability](https://invariantlabs.ai/blog/mcp-github-vulnerability)                                                                            | Invariant Labs, 2025-05-26                      | 5 3 4 4 | Reproducible demonstration by a vendor, not an incident |
| S26 | [OAuth token security](https://supabase.com/docs/guides/auth/oauth-server/token-security)                                                                     | Supabase, undated                               | 5 5 5 5 | Our login provider's manual                             |
| S27 | [Defense in depth for MCP](https://supabase.com/blog/defense-in-depth-mcp)                                                                                    | Supabase, 2025-09-16                            | 5 3 4 4 | The affected maker admits limits                        |
| S28 | [Asana exposure](https://www.theregister.com/2025/06/18/asana_mcp_server_bug/)                                                                                | The Register, 2025-06-18                        | 5 3 4 3 | Press; no public write-up by Asana                      |
| S29 | [Error messages written for developers](https://arxiv.org/abs/2609.35381)                                                                                     | preprint, 2026-09-29                            | 5 5 3 3 | Measured on benchmarks, one vendor's models             |
| S30 | [Action-space shaping](https://arxiv.org/abs/2609.34971)                                                                                                      | Liu and others, 2026-10-16                      | 5 5 4 3 | Same actions, different schemas; mostly open models     |
| S31 | [Demystifying evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)                                                                  | Anthropic, 2026-01-09                           | 5 4 4 5 | Official practice                                       |
| S32 | [When evaluators disagree](https://arxiv.org/abs/2611.14581)                                                                                                  | Im, 2026-12-15                                  | 5 5 3 2 | Judge agreed with end state in 56.2%; single author     |
| S33 | [MCPMark](https://arxiv.org/pdf/2509.24002)                                                                                                                   | 2025                                            | 4 3 4 4 | State-checked, repeated runs                            |
| S34 | [MCP-GRANITE](https://arxiv.org/abs/2609.24161)                                                                                                               | Paschalides and others, 2026-09-21              | 3 5 4 3 | Controlled, but small local models                      |
| S35 | [Lessons from consolidating](https://amplitude.com/blog/lessons-from-consolidating-our-mcp-server)                                                            | Amplitude, undated                              | 4 3 3 3 | Own report, no success figures; started from 96 tools   |
| S36 | [claude-ai-mcp issue 93](https://github.com/anthropics/claude-ai-mcp/issues/93)                                                                               | users, 2026-03-11, open                         | 5 5 3 3 | User reports, no confirmation                           |
| S37 | [Copilot with fewer tools](https://github.blog/ai-and-ml/github-copilot/how-were-making-github-copilot-smarter-with-fewer-tools/)                             | GitHub, 2025-11-19                              | 3 3 3 5 | Own benchmark; 40 to 13 tools, combined with routing    |
| S38 | [Tool descriptions are smelly](https://arxiv.org/abs/2602.14878)                                                                                              | Hasan and others, 2026-05-31                    | 5 4 3 3 | Large sample; part of the baseline was not rerun        |
| S39 | [Spotlighting](https://arxiv.org/abs/2403.14720)                                                                                                              | Microsoft, 2024-03                              | 4 2 3 4 | Old models, attackers did not adapt                     |
| S40 | [MCP against CLI and skills](https://arize.com/blog/mcp-vs-cli-skills-for-agents-what-our-eval-found-and-which-you-should-use/)                               | Arize, 2026-10-07                               | 4 5 3 3 | 500 trials; vendor; a tool models know by heart         |
| S41 | [MCP or CLI](https://mariozechner.at/posts/2025-08-15-mcp-vs-cli/)                                                                                            | M. Zechner, 2025-08-15                          | 4 3 3 3 | 120 runs: design mattered more than protocol            |
| S42 | [Using server instructions](https://blog.modelcontextprotocol.io/posts/2025-11-03-using-server-instructions/)                                                 | MCP blog, 2025-11-03                            | 5 3 3 4 | 10 runs per cell                                        |
| S43 | [Skills extension](https://modelcontextprotocol.io/seps/2640-skills-extension)                                                                                | MCP maintainers, Final                          | 4 5 5 5 | Needs 2026-07-28; few clients yet                       |
| S44 | [Lethal trifecta](https://simonwillison.net/2025/Jun/16/the-lethal-trifecta/)                                                                                 | S. Willison, 2025-06-16                         | 5 4 4 4 | The widely used framing                                 |
