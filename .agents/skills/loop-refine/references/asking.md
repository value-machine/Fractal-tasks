# Asking the owner — what the loop adds

**When** to ask is [`agent-behavior` rule § When to ask](../../../../.claude/rules/agent-behavior.md) (choice definition and stop list). **How** is the same rule's § How to ask, loaded in every session. This file adds only what a lap needs on top.

## Around the question

- **Log it.** Every answer, and every clear winner after naming the alternatives, goes into the lap's `DECISIONS.md` ([`decisions-template.md`](decisions-template.md)) so no later stage asks it again.
- **Think between questions.** After an answer, update the ledger and check the answer against the perimeter, non-goals and neighbor map before deciding the next question. An answer often changes which question comes next, or removes it. Never queue, preview or merge questions.
- **Evidence goes in chat, the choice goes in the tool.** The chat message says what the repo shows (or that it is uncertain) and, when options differ in cost, a short comparison, with estimates marked as estimates (`loop-plan` verifies exact numbers); a table is fine there.

## The options

- Start from the alternatives the owner is really choosing between, found by reading the repo first. Don't generate options from a list of axes. When the repo could still answer part of the question, read further and ask again instead of asking early.
- Each option says what follows from picking it: what the user gets and what it costs. When options differ only by preference or product intent (placement, wording, which of N), a plain consequence is enough.
- An option that beats the others on everything is not a question: name the alternatives, log it as a clear winner, and move on.
- One question decides one thing. Split a question whose branches differ on two independent choices.
- Ask at the level the owner can answer: behavior, scope and edges ("is v1 just browsing cached data, or working offline and syncing later?"). A mechanism choice is the agent's, unless it changes product scope, a performance budget or which neighbors are touched.

## Visual questions

When the options differ in how something looks or is laid out, or the vision says the owner prefers visuals, ask on a visual question card instead of the question tool: real visuals of the options, picked on the test board ([`test-board.md`](../../loop-verdict/references/test-board.md) § Visual questions). This holds with the away switch on or off. Where the host can't publish artifacts (Cursor, a terminal), ask with text options as usual.

## Challenging the premise

When the options all rest on an assumption that looks doubtful for this question, offer one option that questions it, concrete and grounded in the repo: the problem may need a smaller or different capability, the work may belong in an existing flow or surface, a package or shipped example may cover it ([`spec-reuse-package`](../../spec-reuse-package/SKILL.md)), it may be better deferred, or a config or content change may solve it without code. Leave it out when no assumption is in doubt; a generic "rethink the approach" is never an option (refine-core-path D2).

When the owner picks it, the assumption is reopened: say which earlier decision or perimeter line it overturns, update that row in `DECISIONS.md`, and ground again from that level before the next question.
