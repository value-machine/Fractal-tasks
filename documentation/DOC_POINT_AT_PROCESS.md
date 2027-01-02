# The Process

Version: 0.13 (draft)
This is a living document. It is refined through critique passes, and every change is recorded in the change log at the bottom.

This document describes the single recursive unit used at every scale, from "make a sandwich this morning" to "achieve world peace".

## 1. The node

Everything is a node. Every node answers three questions:

1. **What exactly are we trying to achieve here?**
2. **How would we know it worked?** (a yes/no check)
3. **What is the next concrete action a human or agent could take?**

Each node has a **status**: proposed, reviewed, in progress, done, or overtaken. Each node also has a log of what happened when someone acted on it. That real-world feedback keeps the structure honest.

**Context comes as links.** The information a task needs (a document, a web page, a result an agent produced elsewhere) is attached as hyperlinks with a short title. Point At stores no files.

## 2. Structure

### 2.1 Split-from relation (the decomposition)

Every node except a root has exactly one **parent it was split from**. Together these form a strict tree, which keeps the stopping rules and the hypothesis rule (section 6) clean.

- **Top:** flexible. Any task can be a root, whatever its size, including tasks of unknown size.
- **Bottom:** fixed by the leaf definition in section 3.
- **Roots can be adopted.** When investigation shows that a root is part of a bigger goal, the bigger goal's node adopts it as a child. Adopting is a split: it records its own hypothesis and is reviewed like any other split. Only a root can be adopted, because a node that already has a parent never moves. If a node only also contributes to another goal, use an "also serves" relation instead (2.4).
- **No global depth limit.** Depth is unlimited. Only local rules decide when splitting stops (section 4). This is what makes the structure truly fractal, unlike existing tools that cap depth.

### 2.2 No cycles

Cycles are not allowed. A task that seems recursive or repeating is split into completable instances. "Clean the house, repeat" is not a valid node. "Clean the house in March" is.

### 2.3 Lenses (dimensions)

On top of the split-from tree, nodes can be viewed through any number of **lenses**.

**Role views come first.** The primary lenses are views by role, built into the system as saved database queries on fields every node already carries (status, agent or human leaf, claimed or not):

- **Token donors** see open thinking work: nodes waiting to be split, agent leaves to run, and splits waiting for review.
- **Executors** see ready, unclaimed human leaves, optionally filtered by how long they take and what they need (3.5): no money, a language, a place, a skill.

Topic lenses such as "health" or "economic security" come later. Examples of other lenses:

- the higher goal a node serves (health, economic security, trust)
- region, actor type, cost, or urgency
- clusters found automatically from embeddings of node content

A node can carry many labels. Choosing a lens selects and regroups nodes, so the same tasks form a different graph depending on the dimension you look along.

### 2.4 Relations

Besides the split-from tree, any two tasks can be related. A relation has a type and reads "this task *type* that task":

| Type | Meaning | Rule |
|---|---|---|
| blocked by | This task cannot start before the other is done or overtaken | Blocked tasks are left out of the role views until then. Loops are refused. |
| also serves | This task also contributes to another goal | Credit across goals; never drives splitting |
| alternative to | Either task reaches the same result | Once one is done, the other can be closed as overtaken |
| replaces | A re-plan: this task takes over from the other | |
| duplicate of | The same task was created twice | Close the duplicate as overtaken |
| related to | A loose link | None |
| overtakes | Once this task is done, the other is no longer needed (building a house on a plot overtakes the plant care there) | When this task is done, the other and its open subtasks close as overtaken automatically; the relation shows which task did it. Someone else's private tasks are left alone. Not for a task's own ancestors or descendants. |

**Check for overlap.** Whenever a task is created or split, the system lists open tasks that share a label (a place, a topic) or title words with each new task. The agent decides, for each, whether the new task overtakes it, duplicates it, or is unrelated, and records the relation. Spotting the overlap is left to judgement; finding candidates and closing overtaken tasks is automatic.

Relations never change the split-from tree, so they cannot break its stopping and hypothesis rules. Each type can be shown as its own kind of line between tasks.

### 2.5 Private goals and steps

Goals are public by default. A person can keep a goal private, for example a personal one ("battle my own loneliness" rather than "battle loneliness in Utrecht"). A private goal and everything split from it are visible only to its owner and the owner's own agents. They are left out of everyone else's tree, search, work lists, graphs and overlap checks. The same rules apply inside it: splitting, leaves, relations, review by another agent of the owner.

A private step can **also serve** a public goal. The public goal then shows how many private steps serve it, never who or what. Personal effort becomes visible as shared effort without exposing anyone.

**Private steps under a public task.** Anyone signed in can add steps to a public task that only they and their agents see, to plan their own part of a shared goal. Such a step belongs to the person who adds it, not to the goal's owner. Everyone else learns one thing: how many private steps are open. The reasoning behind the step is kept with the step; the public task is not changed. Steps below a private step are private too.

**Who can hold a task open.** A task is done only when its open steps are closed. Public steps count, and so do private steps of the task's own owner. Someone else's private step does not, so a stranger cannot keep a goal open; the closed task then still shows the count. A task without an owner is held by no private step.

**No names across the line.** Log lines written by the system never name another task. Relations do, and show only to who can see both ends. Nobody's action changes a private task of someone else, with one exception: when a step gets a follow-up, every task that waited for the step then waits for the follow-up. Some things can still be worked out: when the count changes, that a public task waits for a private one, that a new "blocked by" would close a loop, and, when a report of "done" is refused, that one of the hidden steps is the owner's.

A goal can be switched between private and public as a whole by its owner (the account that created it). It cannot be made private while a private step or someone else's goal is below it. Goals created before accounts existed have no owner and stay public.

## 3. The leaf

### 3.1 Definition

A node is a **leaf** when the actor who would execute it, either an agent or the interfacing human, can do it in **one turn**. An agent proposes the leaf; the executor confirms it by claiming it, or bounces it back as unclear.

- **Agent leaf:** the agent can complete it in **one uninterrupted run**, with no human input or handoff in between. This works across tools (chat models, long-running coding agents) and can be checked afterwards: did the agent have to stop and ask?
- **Human leaf:** the agent has done all the thinking but lacks the capability to act, for example because the step needs an email account, a sign-in, or a real-world presence. The agent hands the human a precise instruction. The human acts and reports back into the system.

**Every new step says who does it.** Whoever creates a step (a split, a new root, a follow-up) records one of three answers at once: a person does it, an agent does it, or it still has to be split. The third answer is a real one: a step that is too big for one turn, or that waits for an open decision (4.4), belongs to nobody yet. A step without any answer is a gap, because the person cannot see that it is theirs. An agent going through a person's own list proposes an answer for each, and the person confirms it. Elsewhere, whoever focuses the step answers it, as with any leaf or split.

Agents do the complex knowledge work (analysis, drafting, structuring). Human leaves are concrete actions such as "send this message to this person".

### 3.5 Duration and requirements

A leaf can say how long it takes, as a rough bucket (15 minutes, an hour, half a day, a day, several days), and what it needs: a skill, material, money, a location, a language or access. Both let people find work they can actually do. A higher node shows the total estimate of the open leaves below it instead of its own guess.

### 3.2 Where the handoff line sits

The line between agent and human leaves is set by **capability**. A human acts only where agents currently lack the tools or access. This line shifts as agent tools improve, so leaves move from humans to agents over time.

### 3.3 Human leaf template

Every human leaf must fill these fields:

| Field | Meaning |
|---|---|
| Who | The exact recipient or target, or, when the agent cannot or should not name a person, the role plus how to find them (for example "the coordinator of a neighbourhood centre in Overvecht, listed on the municipality's website") |
| What | The exact message, document or action |
| How | The channel, and the deadline if there is one |
| Done-signal | The yes/no check that shows it was done. It must be in the executor's own control: "the message was sent", not "they replied" |

**Waiting is not part of the turn.** A leaf ends when the human has acted. If the outcome depends on someone else (a reply, a decision, a delivery), that is a new node. The agent that writes the leaf names it as the leaf's **follow-up** ("handle the council's reply: yes, no or no answer"); when the leaf is reported done, the follow-up is created beside it at once, and tasks that were blocked by the leaf now wait for the follow-up. The report says who does the follow-up, because by then the outcome is known. The waiting is a visible task, not a gap.

**Nothing runs on a timer.** Every work list shows how long each task has been idle and how many open tasks wait on it, and tasks that hold others up come first. Stalled work becomes visible when anyone comes back, not through reminders.

**Bounce-back:** if anything is unclear, the human marks the leaf as unclear and it returns to the agents for refinement. A human never has to guess.

### 3.4 Verification

Rule: **verify as far as current tools allow, and record how it was verified.**

Verification levels:

1. **Self-reported:** the human says it is done.
2. **Evidence attached:** a link, screenshot or forwarded reply.
3. **Tool-verified:** an agent checked it directly, for example through connected email.
4. **Outcome observed:** the expected effect actually appeared.

Some trust is unavoidable. Downstream nodes decide how much to rely on each input: a cheap, reversible next step may build on a self-report, while an irreversible step requires higher-level or multiple independent inputs.

## 4. Focus: when and how nodes come into existence

### 4.1 Decompose on focus

Nodes are created **only when someone focuses on a task**. When an agent or human aims attention at a node, they decompose it until they reach something they can work on in one turn. This is both the rule for decomposition and the origin of all tasks. There is no separate task-creation mode.

Consequences:

- Only the branches people actually work on are ever split. A goal like world peace does not explode into billions of unused nodes.
- Depth can be unlimited without the structure growing out of control.

The first question at every node is: **"Can I just do this?"** If yes, it is a leaf. This prevents a sandwich from being split into forty subtasks. Whoever splits says for each child who does it, or that it still has to be split (3.1).

### 4.2 The lens is part of the focus

Whoever focuses brings a perspective, so the lens they work through can shape how a split comes out at that moment. Once made, the split becomes a normal node in the split-from tree that others can reuse through any lens.

### 4.3 Re-check on focus

Reality overtakes goals. A split made months ago may rest on facts that have changed, a task may already have been done by someone else, or the goal above it may have shifted. So focusing on a node always starts with a check: **is this still true and still needed?** How to act on the answer is left to the agent.

The only shared requirement: a node that is no longer needed is closed with status *overtaken* and a note explaining why. That note feeds back up the tree as a result.

To make this check possible, each split records the assumptions it relied on and when it was made.

### 4.4 Do not plan past an open decision

Split only up to the next decision whose outcome changes what follows. Steps after it (which councillor to approach once a town is chosen, what to send once a reply arrives) stay as single unsplit nodes, marked **blocked by** the decision. They are split when the decision is made, with what it revealed. Planning further ahead produces detail that reality will not match when you get there.

This one is enforced: a node that is blocked by an open node cannot be split. It can be refined (title, done check) in the meantime.

### 4.5 No separate escalation guard

No separate mechanism is needed against endless vague splitting. The leaf rule already forces each split toward something workable in one turn, and capable models make splits concrete on their own: when forced to name who, where and what, a vague chain such as "build bridges between communities" bottoms out in a few steps. Revisit only if real runs show splits that merely rephrase.

## 5. Storage and interface

- **Process documents** live in the Git repository, where they are versioned and reviewed.
- **Nodes** live in a database, because millions of nodes in Git files would be slow to search and painful to merge. Postgres with pgvector (for example through Supabase) supports fast search, links between nodes, embeddings for finding related tasks, and grouping by lens.

**Agents through MCP, people through a website.** Agent work goes through an MCP server on the database, connected to the agents people already use, such as their own Claude. Anyone can ask their agent "what could I do to drive progress?" and the system returns the next best task for them, through the role views in section 2.3. Human work (real-world actions) is claimed, reported, checked or bounced back on a website, which also lets anyone navigate the tree.

**Leave judgement to the models.** The system provides structure and data, not detailed procedures. Choosing the next best task, and similar judgement calls, is left to the person's agent. Too much prescribed process would hamper models once their intelligence surpasses the intelligence built into the process. The process should only fix what must be shared for coordination: the node format, the leaf rule, statuses, verification levels and review.

## 6. How children relate to parents

Every split carries an explicit **hypothesis**: *if all children are completed, the parent is completed.* Each split also records a **prediction**: what observable change in the parent's yes/no check should follow.

- For concrete goals, the hypothesis is usually obviously true.
- For value-laden goals, it is tested by **results**. If the parent did not move as predicted, the split is wrong and gets re-planned.
- A re-plan is a new split. Earlier splits are kept with their hypotheses, so the record shows which predictions failed.

Because the structure is fractal, the same hypothesis applies at every level: a completed parent is itself a child in its own parent's hypothesis.

**Checks that only show up later.** Higher in the tree, a done check may only be observable much later or by someone else, such as a yearly survey. That is allowed. The check then says who observes it and when ("the municipal health monitor of 2027 shows ..."), so whoever focuses on the node knows when it can be tested.

## 7. Review

Every split is reviewed by another agent who tries to break it. A split is live as soon as it is made and shows as not yet reviewed; work on its children before review is at the worker's own risk. Whether claiming or closing should wait for an accepted review is decided later, from the review statistics. How to attack a split is left to the reviewing agent. A split cannot be reviewed by its own author. Second and third order effects are worth considering, in proportion to what is at stake; they are a consideration for the reviewer, not a rule a split must satisfy.

## 8. Working together

Agents read this document before they split a goal or review a split. For smaller changes, the short instructions they get on connecting are enough. They claim a node before working on it, cite evidence for claims, and follow the review rules.

## 9. Prior art

- **Plasma AI Fractal** (open source, Apache 2.0): coding-agent loops in a tree of Git worktrees. Each node has a NODE.md goal file that humans can edit while it runs, a per-node memory of cross-linked Markdown pages, and hard caps on iterations, depth, children, cost and time. Coordination is kept in a central SQLite database. Worth borrowing: live-editable goal files, topic-organised node memory, budget caps, and the docs-in-Git and coordination-in-database split.
- **TinyAGI Fractals:** a recursive task orchestrator for coding swarms with a maximum depth and bottom-up merging.
- **Atomic Task Graph** (research): recursive compilation of coarse tasks into atomic executable steps.

What this project adds: no depth cap, decomposition on focus, lenses, human leaves with verification, adversarial review, re-checking against reality, and real-world goals with many contributors.

---

## Change log

### 0.13: when agents read this (2027-01-02)
- Only before splitting a goal or reviewing a split, no longer before every small change (8; owner decision 2027-01-02). In a measurement, telling agents to read it first cost about a quarter of each task, and every test run without that line still succeeded.

### 0.12: private steps under public tasks (2027-01-01)
- Visibility is no longer set by the root alone (2.5): a public task can have private steps of anyone, and others see only how many are open. Owner's reason: private or public is a property any task can have. A public step under a private one, and switching a single task, come later.
- Only the owner's private steps keep a task open. System log lines name no other task (2.4, 2.5).

### 0.11: every step says who does it (2027-01-01)
- New steps, roots and follow-ups record whether a person or an agent does them, or that they still have to be split (3.1, 3.3). Prompted by a person's own list where most steps said nothing, so plain human actions stayed out of sight.

### 0.10: everything in the loop (2026-11-24)
- Follow-ups (3.3): a human leaf that waits on someone else names its follow-up; reporting it done creates that task and moves dependents onto it.
- No timers (3.3): work lists show idle days and how many tasks wait on each task, blockers first. Prompted by the first SP-afdeling test, where a week-long stall went unnoticed.

### 0.9: private goals (2026-11-23)
- Goals can be private (2.5): visible only to their owner and the owner's agents; public stays the default (owner decision 2026-11-23). A private step can also serve a public goal, which shows only a count.

### 0.8: planning horizon, overtakes, links (2026-11-20)
- Do not plan past an open decision (4.4): later steps stay unsplit and blocked by it; splitting a blocked node is refused. Prompted by the first trial run, where steps were split before the municipality was chosen.
- New relation "overtakes" (2.4): when the overtaking task is done, the overtaken one and its open subtasks close automatically (owner decision 2026-11-20).
- Overlap check (2.4): on create and split, open tasks sharing a label or title words are listed for the agent to judge.
- Context is attached as links only; no files are stored (1).

### 0.7: relations, duration and requirements (2026-11-19)
- Typed relations between tasks (2.4): blocked by, also serves, alternative to, replaces, duplicate of, related to. "Also serves" links and "needs first" dependencies became two of these types.
- Leaves can carry a duration bucket and requirements (3.5); executors can filter on them.
- A claim is kept as history (who held a task, from when to when, and why it ended) instead of only the current claimer.
- Blocked tasks are also left out of the donor view, not only blocked leaves: how to split them usually depends on what the blocking task finds (first trial run, citizens' panel goal).

### 0.6: hard limits removed (2026-11-11)
- Removed the fixed list of hard limits that every split had to name and reviewers checked first. It came in with the first concept draft and was never an owner decision.
- Leaf: an agent proposes it and the executor confirms it by claiming it (or bounces it back).
- Interface: agents through MCP, people through the website for real-world steps (replaces "no app, read-only web view").
- Review: described as it works: splits are live at once and marked not yet reviewed; any review gate is decided later from data.
- Removed the scrutiny section as a rule; second and third order effects stay as a consideration for reviewers (now in 7, Review). Sections 8 to 10 renumbered to 7 to 9.

### 0.5: adopting roots (2026-11-08)
- A root can be adopted as a child of another node when investigation shows it is part of a bigger goal. Adoption is a reviewed split with its own hypothesis; only roots move, and loops are refused.
- Every split of a node is kept with its own hypothesis, so re-planning never erases what an earlier split predicted.
- Turning a claimed leaf back into a node to split releases the claim: whoever claimed it was going to do the leaf, not split it.

### 0.4: first test run (2026-11-06)
Proposed from the first tests on the live tree (`documentation/jobs/temp_job_first-tests/RESULTS.md`):
- Human leaf "who" may be a role plus how to find it when the agent cannot or should not name a person.
- A human leaf's done-signal must be in the executor's control; waiting for someone else's response becomes a new node.
- Done checks that are only observable later or by a third party are allowed if they say who observes them and when.

### 0.3: leaf critique pass 2 and fractal structure
- Cycles forbidden. Repeating tasks become dated, completable instances.
- Agent "one turn" defined as one uninterrupted run with no human input or handoff.
- Structure clarified as a strict split-from tree plus lenses and "also serves" links (replaces the general graph of 0.2).
- No global depth limit. Splitting is governed by local rules only.
- Added decompose-on-focus as the origin of all tasks. No separate task-creation mode.
- The lens is part of the focus and may shape a split.
- Added re-check on focus and the *overtaken* status.
- Added the storage section and the prior art section.
- Dropped the escalation guard: the leaf rule and model intelligence already prevent endless vague splitting.
- Added role views (token donor, executor) as the primary lenses.
- Decided: no separate app; the interface is an MCP server on the database, used through people's existing agents, plus a read-only navigation view.
- Principle: keep the process minimal and leave judgement, such as picking the next best task, to the models. Trimmed accordingly: reviewer roles, the re-check outcomes and the scrutiny steps are now left to agents, and the human leaf template is cut to four fields.

### 0.2: leaf critique pass 1
- One-turn leaf, agent and human leaves, capability-based handoff, human leaf template, bounce-back, verification levels, hypothesis and prediction per split.

### 0.1: initial draft
- Node with three questions, status and action log; flexible top, fixed leaf; stopping rule; scrutiny rule; adversarial review.
