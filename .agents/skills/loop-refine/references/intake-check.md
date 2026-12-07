# Intake check

How [`loop-refine`](../SKILL.md) step 2 reads what kind of request it has before the brief is drafted. A request where the owner already chose what to build is refined as it stands; a request that is still a problem, or a signal from someone else, first needs to know who has the problem, what they do today and how much evidence stands behind it, or the brief scopes a solution nobody checked. The counterpart of [`ready-check.md`](ready-check.md), which checks the finished brief. Adopted from Compound Engineering's product pressure test (`ce-brainstorm` § 1.2, v3.38.2) (refine-intake-check D1).

## Judge the state

Run it after the one-piece check; on a split request, judge the chosen piece. From the request's wording and context alone (no task field holds it), pick one:

1. **Decided change:** the owner already chose what to build ("add a CSV export button to the tasks page"). Refine as today; skip the rest of this file.
2. **Problem or need:** the owner names what is wrong or wanted, but the solution is still open ("I can't get my tasks out of the app").
3. **Outside signal:** the request carries someone else's words: user feedback, a tester note, a complaint, a signal-adapter row.

A request that names a concrete screen, control or behavior is a decided change, even when its description says why users want it. Between a problem and an outside signal, when unclear, take the outside signal: its answers cost a few reads.

## Answer silently (states 2 and 3)

From the vision, feature READMEs, code and the request itself, answer without asking the owner:

- **Who has it:** which user or role, as narrowly as the evidence allows.
- **Today's workaround:** what they do now, and what it costs them.
- **Smallest version:** the least that removes the problem. A good workaround can shrink the scope: build only the gap it leaves. Never shrink a solution the owner named; this applies only while the solution is open.
- **Evidence** (state 3): how many people, how often, and where it came from.

Write `unknown` for anything the sources don't show; never guess a number or a person.

## Into the brief

- **Problem:** the one sentence names who has it and what it costs them.
- **In scope:** the smallest version, not the first solution that came to mind.
- **Evidence / Workaround line** under § Problem ([`brief-template.md`](brief-template.md)), for states 2 and 3 only.

This check adds no owner question. When an answer would choose product behavior or scope that nothing settles, it is a gap: step 6 handles it like any other, under the stop list of [`agent-behavior` rule § When to ask](../../../../.claude/rules/agent-behavior.md).
