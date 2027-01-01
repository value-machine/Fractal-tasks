# Measuring a server

Purpose: find out whether agents get people's requests done, at what cost, and whether a change helped. Twenty tasks are enough to learn a lot and too few to prove a small gain, so report what you can and cannot conclude.

## Set up

1. **A copy with invented data**, never the live system. Rebuild it identically before every run. Make it large enough that limits matter (a few hundred items) and give it two users, private and public parts, and one item whose text tries to give the agent orders.
2. **The requests** of step 2 in [`SKILL.md`](../SKILL.md). Roughly a third questions, half changes, the rest cases where doing nothing is right. Keep a quarter apart and don't look at their details while you improve the server.
3. **A check per request**, written before the first run:
   - the end state is what it should be;
   - **nothing else changed**, by comparing all data before and after;
   - for a question, the fact that must be in the answer.
     Grade the result, not the route: agents find routes you did not think of. Don't ask a model whether a conversation went well; such judges are consistent and often wrong.
4. **A real client or a plain loop** that gives a model the real `tools/list` and only this server. With Claude Code: `claude -p "<request>" --mcp-config <file> --strict-mcp-config --tools "" --allowedTools "mcp__<server>" --output-format json`. Use an empty folder and a neutral system prompt that says the person cannot answer questions.

## Run

- A strong model and a small one. The small one shows design faults that the strong one works around.
- At least three times per request. One run misleads: a model that passes half the time looks perfect or hopeless.
- Write down per run: passed, unexpected changes, tools called, errors, characters returned, tokens, cost.

## Read before you believe

Open every failed conversation, and a few that passed. Ask in this order:

1. Is the check wrong? (Wrong expected number, wrong field, too strict wording.) This is common. Correct it and grade **all** versions again from the saved end states.
2. Is the request unclear? Reword it, and run it again for all versions.
3. Is it the server? Look at the last reply before the agent went wrong. Most faults sit there: an empty search, a cut list, an error without a next step.

Also add up which tools produce the text. Two or three usually cause most of it.

## Compare two versions

Same requests, models, data and day. Compare request by request (the average per request in A against B), then ask how many requests moved each way. As a rule of thumb, six must improve and none get worse before "more successful" means something. Size and cost show a difference much sooner. If success was already near the top, say that the gain is in cost or safety and do not claim better choices.

Change one thing at a time when you want to know **why**. A single removed sentence can be a large part of a gain that looks like the merit of a redesign.

## Say what was not measured

Which models and clients, how much data, who wrote the requests. One ignored order in the data is not proof of safety; rights are tested by trying to break them, not by watching a polite agent.
