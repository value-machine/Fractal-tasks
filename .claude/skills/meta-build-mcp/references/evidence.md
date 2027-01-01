# Evidence

What the steps rest on, with how sure it is. Checked on 2027-01-01 against specification revision **2026-07-28**. MCP and its clients change quickly: look a fact up again before a decision depends on it, and prefer the specification and the clients' own pages over articles.

## How sure

| Claim                                              | Sure        | Basis                                                                                                                               |
| -------------------------------------------------- | ----------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Keep replies small and in pages                    | High        | Vendors, several open servers and our own measurement agree                                                                         |
| Grade on end state                                 | High        | In one study a judging model agreed with the end state in 56% of cases [1]                                                          |
| Label every tool; separate reading from changing   | High        | Specification defaults [2]; required by the Claude and ChatGPT directories [3][4]                                                   |
| Text in the reply must be complete alone           | High        | VS Code and Codex source pass on structured data and drop the text; other clients pass on only text [5]                             |
| Labels around untrusted text do not stop an attack | High        | Under 2% success in the maker's test, above 95% once attackers adapt [6]                                                            |
| Errors should name the next call                   | Medium-high | One preprint: 6% recovered after "wait before retrying", 88% when the call was named [7]                                            |
| One tool for everything works worst                | Medium      | Two studies, mostly small or open models [8][9]                                                                                     |
| 20 to 30 tools is fine                             | Medium      | No controlled test at this size on strong models was found; figures between 10 and 50 are vendor advice                             |
| Longer descriptions help                           | Low         | +6 points success in one study, with 67% more steps and a loss in one of six cases [10]                                             |
| Server instructions reach the model                | Depends     | Claude Code yes, cut at 4,096 characters (2,048 in versions before 2.1.296) [11]; users report that claude.ai does not pass them on |

**One measured case.** A server with 23 tools, 28 requests, two models, three runs each. Agents picked well from the start (84 of 84 on the stronger model), so a redesign could not improve that. Short replies, pages, a better search and no "read the process first" cut the returned text by 88% and the cost by 71%. Removing that one instruction alone gave 27%. Search that needed every word to match had made the smaller model create duplicates.

## What clients do

| Topic      | Known                                                                                                                                               |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Loading    | Claude Code, Codex and Cursor can show names first and load a tool's definition when needed                                                         |
| Length     | Claude Code: instructions and directly loaded descriptions 4,096 characters, others 16,384 [11]. OpenAI asks for the essential in the first 512 [4] |
| Reply size | Claude Code: 25,000 tokens, and text over 50,000 characters goes to a file [11]. claude.ai about 150,000 characters                                 |
| Names      | Specification up to 128 characters [2]; Claude directory 64 [3]; some clients cut the name with its prefix at about 60                              |
| Repeating  | Claude Code repeats a dropped call only for read-only or idempotent tools [11]                                                                      |
| Tool list  | Kept by claude.ai until refreshed, and by published ChatGPT apps until they are reviewed again                                                      |

## Protocol, for remote servers

- Revision 2026-07-28 has no handshake and no sessions. Each request stands alone. Older clients still send the handshake, so serve both [12].
- Tools are returned in a fixed order. The list may depend on the caller's rights, not on earlier calls [2].
- Login: publish protected resource metadata, answer 401 with a pointer to it, accept only tokens issued for this server, and never pass the token on [13]. Some login providers put the same general audience in every token; then check which client it was issued to.
- Check the `Origin` header.
- TypeScript: package `@modelcontextprotocol/server` (major version 2) serves the 2026-07-28 revision. The older `@modelcontextprotocol/sdk` (version 1) stops at 2025-11-25 and promises fixes for at least six months after 2026-07-27. Other languages: see their SDK page.

## Shapes

| Situation                                                  | Shape                                                                                                                                    |
| ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| People in a chat app, up to some 40 actions                | One tool per action, split by risk                                                                                                       |
| Many near-identical actions with the same risk             | One tool with a short list of values                                                                                                     |
| Hundreds of endpoints                                      | A search tool plus running code in a sandbox, with dangerous actions as separate tools. Some directories refuse a general "execute" tool |
| Developers with a shell and a well-known command line tool | That tool plus a short skill                                                                                                             |
| Long rules or a method to teach                            | A skill next to the server; keep a tool that returns the text for clients without skills                                                 |

## Sources

1. Im, _When evaluators of AI agents disagree_, 2026-12: <https://arxiv.org/abs/2611.14581>
2. MCP specification, tools: <https://modelcontextprotocol.io/specification/2026-07-28/server/tools>; hints: <https://blog.modelcontextprotocol.io/posts/2026-03-16-tool-annotations/>
3. Anthropic, connector review criteria: <https://claude.com/docs/connectors/building/review-criteria>
4. OpenAI, guidelines: <https://developers.openai.com/plugins/plugin-guidelines> and <https://developers.openai.com/plugins/build/mcp-server>
5. Source of VS Code (`mcpLanguageModelToolContribution.ts`) and Codex (`protocol/src/models.rs`), 2026-12
6. Microsoft, _Spotlighting_, 2024: <https://arxiv.org/abs/2403.14720>, against Nasr and others, _The attacker moves second_, 2025-10: <https://arxiv.org/abs/2510.09023>
7. _MCP error messages written for developers_, 2026-09: <https://arxiv.org/abs/2609.35381>
8. Liu and others, _Action-space shaping_, 2026-10: <https://arxiv.org/abs/2609.34971>
9. Paschalides and others, _MCP-GRANITE_, 2026-09: <https://arxiv.org/abs/2609.24161>
10. Hasan and others, _Tool descriptions are smelly_, 2026-05: <https://arxiv.org/abs/2602.14878>
11. Claude Code, MCP: <https://code.claude.com/docs/en/mcp>
12. MCP specification, versioning: <https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning>
13. MCP specification, authorization: <https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization>

Worth reading in full: Anthropic, _Writing tools for agents_, 2025-09: <https://www.anthropic.com/engineering/writing-tools-for-agents>; the open servers of Sentry (<https://github.com/getsentry/sentry-mcp>, `docs/contributing/`) and GitHub (<https://github.com/github/github-mcp-server>).
