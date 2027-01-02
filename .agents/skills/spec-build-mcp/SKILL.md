---
name: spec-build-mcp
description: >-
  Designs, builds, judges or reworks an MCP server so that agents can use it well: which tools to
  offer, names and descriptions, bounded replies, errors that help an agent recover, risk labels,
  rights checked on the server, changes that don't break connected agents, and a test with
  realistic requests graded on the end result. Works for any subject and any repo. Use when
  someone wants to "build an MCP", "make an MCP server", "add a tool to our MCP", "connect our app
  to Claude or ChatGPT", "why does the agent pick the wrong tool", "our MCP eats too much context",
  or asks whether an MCP server is any good. Not for using somebody else's MCP server or API
  (use loop-plan).
---

# spec-build-mcp

When this skill is done, there is an MCP server (or a verdict on one) that was shaped by what people will ask, tells an agent the truth about every tool, keeps each reply small, guards its data itself, and was tested by letting a model work with it.

**The idea behind every step:** the user of an MCP server is a model that sees only text. It cannot look at your code, your screen or your documentation. It sees tool names, perhaps the descriptions, and then whatever your replies say. Everything you send costs room in its memory for the whole conversation. So a good server is not an API with a new front door. It is a short, honest set of actions whose every reply tells the agent what is true and what it can do next.

The steps use no repo-specific knowledge. To take the skill to another repo, copy the folder; only § Edges and § Not for point at neighbours here.

## Edges

| Field       | Value                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| In          | What people want to get done through an agent; the data or API behind it; for an existing server its real `tools/list` answer and code                                                                                                                                                                                                                                                                                   |
| Out         | Server code with its checks and test requests, or a verdict per tool; the design notes the project keeps                                                                                                                                                                                                                                                                                                                 |
| Calls       | always → [`references/checklist.md`](references/checklist.md) · first server, or unsure what "good" looks like → [`references/worked-example.md`](references/worked-example.md) · before measuring or comparing two versions → [`references/measuring.md`](references/measuring.md) · a choice is disputed, or a fact about a client or the specification is needed → [`references/evidence.md`](references/evidence.md) |
| Called by   | [`loop-plan`](../loop-plan/SKILL.md), [`loop-check`](../loop-check/SKILL.md) · owner                                                                                                                                                                                                                                                                                                                                     |
| Next        | Back to the caller; code lands as a lap                                                                                                                                                                                                                                                                                                                                                                                  |
| Owner stops | Stop list ([`agent-behavior` rule § When to ask](../../../.claude/rules/agent-behavior.md)): a new dependency, who may do what, what becomes public                                                                                                                                                                                                                                                                      |

## Steps

1. **Check that MCP is the right shape.** It is when people work in a chat app or an agent without a shell, when each person signs in as themselves, or when access must be controlled. For developers with a shell and a well-known command line tool, that tool plus a short skill is often cheaper. With hundreds of endpoints, don't make hundreds of tools; see [`evidence.md`](references/evidence.md) § Shapes.

2. **Write the requests first.** Ten to twenty sentences real people would type, without tool names: questions, changes, chains of two or three steps, and some where the right outcome is to do nothing (it already exists, it is not allowed, text in the data tries to give orders). Write down for each what must be true afterwards. This list decides which tools exist, and later it is the test. Starting from the API instead gives you tools nobody asks for.

3. **Choose the tools from the requests.**
   - One tool is one thing a person would recognise as an action, not one endpoint. Steps that always follow each other become one tool.
   - **One tool, one kind of risk.** Never put reading and changing, or adding and deleting, behind one tool with an `action` field: people grant permission per tool, and labels apply per tool.
   - Two tools that could both answer the same request is the real cause of wrong picks. Sharpen or merge those. There is no proven maximum; 20 to 30 clearly different tools work.
   - Show a tool only to callers who may use it, when rights differ. If others will still ask for it, say in the neighbouring tool what is not possible here and who can do it. Otherwise the agent looks for another way, such as a public comment nobody asked for.

4. **Write each tool for a reader who sees nothing else.**
   - **Name:** verb and object, in the words people use, under 40 characters. Some clients show only names until a tool is needed.
   - **Description:** first sentence what it does, in words someone would search for. Then when to choose it over its neighbour, what comes back, what it refuses. Facts, not orders to the model ("Returns …", not "You must always …"): directories reject orders, and capital letters cause overuse.
   - **Fields:** a flat object, clear names, lists of allowed values where they exist, meaning explained on the field itself. No either/or at the top level, and optional rather than "value or null": several clients break on those. Check combinations in the code.
   - **Leave out what the server already knows**, above all who is calling.
   - **Labels:** `title` and all four hints on every tool, set truthfully. An unset hint means "may destroy things". Overwriting, closing and publishing count as destructive, also when they can be undone.

5. **Make every reply small and complete.**
   - Lists return a few fields per item: an id, a name a person would recognise, and what is needed to choose. One other tool returns one item in full.
   - Every list has a page size, a way to get the next page, and says how many there are. A list without a limit is fine on day one and ruins every conversation a year later.
   - Cut nothing silently. Say what was left out and how to get it.
   - A search that finds nothing says so, and offers near matches. An empty list makes an agent create a duplicate.
   - After a change, return what is now true, briefly. Not the whole record and not an empty answer.
   - Compact JSON without empty fields, as text. Clients disagree on which half they pass on when a reply also carries structured data, so the text must be complete by itself.

6. **Write errors as the next instruction**, because agents follow them literally. Say what is wrong, whether anything was changed, and which tool to call next with what. Never only "wait" or "log in". Return refusals and bad input as tool results with the error flag, not as protocol errors: those may never reach the model. Keep unexpected failures general and log the detail on the server.

7. **Guard on the server, on every call.** Assume any text written by a user can steer the agent that reads it. Labels, hints and warnings do not stop that; rights do.
   - Take the caller from the verified login, never from a field. Compare accounts by id, not by display name.
   - Check on every call that this caller may see or change this item, also in search, counts and error messages. Give the same answer for "not there" and "not yours".
   - Look for the dangerous chain: private data, other people's text, and a way to publish. Put a real barrier in it, such as a person's confirmation outside the chat.
   - Build the protection the rules ask for and name the risks that remain. Word filters and home-made locks add code and little safety.
   - Accept only logins issued for this server. Limit how often one caller can call.

8. **Make repeated calls harmless.** Connections drop after the work is done and the client may try again. Setting a value twice is fine: mark it `idempotent`. For creating, recognise the same request and return the existing item, or leave the hint off so that clients don't repeat it.

9. **Check what clients really receive.** Save the real `tools/list` answer and run [`check_tools.cjs`](scripts/check_tools.cjs) on it; what the code says and what goes over the wire differ more often than you expect. Keep that saved answer in the repo and compare it in the tests, so that no description changes unnoticed. Test with two users that one cannot reach the other's data through any tool. Then walk [`checklist.md`](references/checklist.md).

10. **Let a model work with it.** Run the requests of step 2 against a copy with invented data and grade the end result ([`measuring.md`](references/measuring.md)). Read the failed conversations before changing anything: often the test is wrong, not the server.

### Judging an existing server

Do step 2, save its `tools/list`, run the script, call every reading tool on a realistic amount of data and note the sizes, then run the requests. Give each tool a verdict (keep, sharpen, merge, show to fewer, drop) with the evidence next to it. Expect the gain in size, cost and safety rather than in picking the right tool, and say so when that is what you find. Read the access rules yourself: look for a field the agent fills in that takes part in a rule.

### Changing a server people already use

Agents and apps keep old tool lists for days. Add, don't alter: new fields are optional, old fields stay accepted, a renamed tool keeps answering under its old name without being listed. Remove only after the calls to it have stopped.

### Which library

Use the official SDK of your language and its current documentation for syntax; read it rather than writing from memory, because major versions differ. Check which specification revision your version serves and until when it gets fixes. Serve older clients from the same address. Add a framework only for something you can name that the SDK lacks.

## Examples

**Example 1: a new server**
Input: "People should be able to ask Claude about our seed library and reserve packets."
Output: fourteen requests; five tools (`search_seeds`, `get_seed`, `my_reservations`, `reserve_seed`, `cancel_reservation`); the caller from the login; search pages of 20 short lines; a refusal that says "Only 2 packets left; nothing was reserved. Call reserve_seed with packets 2 or less."; 14 of 14 requests right on the end state.

**Example 2: judging**
Input: "Is our MCP any good? It feels slow."
Output: a verdict per tool with sizes. Two lists without a limit cause most of the text, one description orders the model to read a long document first, and choosing tools is fine. Recommendation: fix those three, no rewrite.

**Example 3: pushing back**
Input: "Make one tool `manage_order` with action get, update or delete."
Output: three tools instead, with the reason (permission and labels are per tool, and wrong fields per action are the usual failure).

## Output

```text
MCP: <server> · tools <n> (<read>/<write>) · connect cost <characters or tokens> · largest reply <size> · requests <passed>/<run> on <models> · check_tools <errors>/<warnings> · open: <what is not verified>
```

For a verdict, a table in front of it: tool, verdict, evidence.

## Not for

| Case                                    | Use                                                                 |
| --------------------------------------- | ------------------------------------------------------------------- |
| Using somebody else's MCP server or API | [`loop-plan`](../loop-plan/SKILL.md) (`references/research-api.md`) |
| Writing a skill                         | [`meta-write-skill`](../meta-write-skill/SKILL.md)                  |
