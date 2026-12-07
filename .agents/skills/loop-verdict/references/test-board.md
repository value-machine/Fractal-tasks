# Test board

One standing private artifact per repo where the owner tests and answers: every PR at Stop 2 and every question card, from any session, plain lap or [`loop-orchestrate`](../../loop-orchestrate/SKILL.md) run, away switch on or off (standing-board D1). Test steps never go to chat: chat gets one line per card and stays for steering.

**Surface.** Only where the host publishes artifacts (Claude app, claude.ai/code). Elsewhere (Cursor, a terminal) Stop 2 stays in chat in the [`loop-verdict`](../SKILL.md) format and questions use the question tool. A verdict or answer typed in chat always counts.

## What the board shows

- **PR card** at Stop 2: title, PR and preview links, the [`loop-verdict`](../SKILL.md) step 1 content (steps to try, each with what the owner should see; what checks couldn't cover; choices the owner would notice), a ✓ / ✗ and note per step, **Pass / Change / Drop** (two taps each), and a message thread.
- **Question card**: a question that parks a lap under the away switch, with the question tool's options, recommended first (afk-board D2); or a **visual question** (§ Visual questions), away switch on or off. A pick counts exactly like a chat answer.
- **Run summary** at the top, written when an orchestrator run or away stretch has nothing left to build.
- **Done**, collapsed: merged, dropped and answered cards, with `watch` lines for laps merged without a test (`loop-verdict` step 0).

## Records

The board is one fixed page ([`test-board-page.md`](test-board-page.md)) over the artifact's shared database (`db` capability), read and written with the `ArtifactData` tool. One writer per record, so sessions never overwrite each other (standing-board D2):

| Record | Writer | Holds |
|---|---|---|
| `cards/<lap>` | the session that acts on its verdict: the lap's own session, or the orchestrator for its threads | the card |
| `entries/<id>` | the page | one owner verdict, answer or message |
| `board/summary` | the orchestrator or away stretch that finished | the run summary |

`cards/<lap>`:

```json
{
  "lap": "csv-export",
  "round": 2,
  "title": "Export tasks as CSV",
  "pr": "https://github.com/<owner>/<repo>/pull/42",
  "preview": "https://<preview-host>/",
  "state": "ready",
  "steps": [{ "try": "Open Tasks, tap Export", "see": "a CSV downloads with every task" }],
  "uncovered": "Large backlogs (over 1,000 tasks) not tried",
  "picked": "",
  "replies": [{ "text": "New preview with due dates.", "at": "2026-11-23T10:00:00Z" }],
  "handled": ["e-1732350000000-a1b2"],
  "at": "2026-11-23T10:00:00Z"
}
```

- `state`: `ready` to test · `changing` while a Change is being built · `merging` after a Pass · `done` (then `outcome`: `merged`, `dropped` or `answered: <label>`, and `watch` when merged without a test).
- `round` starts at 1 and goes up with every new preview or question round. An entry for an older round is stale.
- `kind`: absent for a PR card, `question` for a question card (`question`, and `options: [{label, description}]` or, for a visual question, `choices` and `visual`; no PR, preview or steps).
- `entries/<id>`: `{lap, round, kind, at}` plus, by `kind`: `verdict` (`verdict`: `pass` · `change` · `drop`; `text`; `results`: the step ticks), `answer` (`answer`: the option's label or a visual pick's summary; `choice` for a visual pick; `text`) or `message` (`text`).
- `board/summary`: `{run, at, built, toTest: [titles], questions: [titles], merged: [{title, pr, watch}]}`.
- Ticks and notes stay on the device until a verdict sends them (test-board D8).
- **Doorbell.** A database write wakes no session, but a comment sent to Claude wakes every session watching the board. With each entry the page sends one comment on that card (`comments.sendToClaude`) carrying the lap, kind, round, entry `id` and note (test-board D10).

## Steps (any session with a card)

1. **Find** the board: `Artifact` list, title `Test board · <repo>` (the GitHub repo name). None: copy the page from [`test-board-page.md`](test-board-page.md) with the shell command there into `<scratchpad>/test-board/index.html`, set its `<title>` to that title, and publish it once with `capabilities: {db: {}, comments: {}}` and icon `checklist`. List again; if two exist, use the older. The creating session offers once to pin it to the sidebar. The page is never published again, only data is written.
2. **Watch** it while you have a card on it: `ArtifactComments` `watch` with its `url`; stop when your last card is done.
3. **Write your card** with `ArtifactData` `set` on `cards/<lap>` (`if_version` once it exists) when a PR is green with its preview or a question parks; a new preview or question round raises `round`, replaces the steps or question, and sets `state: "ready"`. Chat gets one line: `On the test board: <title> · <board url>`.
4. **On a doorbell**, act only if it names a lap whose card you write; otherwise end the turn. Also check on every other event, so a missed doorbell is still found: `ArtifactData` `query` on `entries` with `lap == <lap>`. For each entry whose `id` isn't in `handled`:
   - **Verdict for the current round:** act as in chat (`loop-verdict` steps 3–5; under `loop-orchestrate`, its step 4).
   - **Verdict for an older round:** don't act; reply that it was for an earlier preview.
   - **Answer:** on a visual card, check `choice` first (§ Visual questions); an invalid one gets a reply asking again. Otherwise act as on the same answer in chat.
   - **Message:** answer with a reply, relaying to the thread when only it can answer.
   Then one `update` of the card: `state`, a one-line reply, the `id`s added to `handled`. Reply to the doorbell thread in one line and resolve it.
5. **Finish the card** on merge, drop or answer: `state: "done"` with `outcome`, and delete its handled `entries`.
6. **Summarize** (orchestrator run or away stretch, when nothing is left to build): `set` `board/summary`, and post one chat line: `Run finished · <board url> · To test: <n> · Questions: <n> · Merged: <n>` (afk-board D3).

## Visual questions

For a question whose options differ in how something looks or is laid out ([`asking.md`](../../loop-refine/references/asking.md) § Visual questions). The visual's form is free; only the return path is fixed (visual-question D1–D4, standing-board D3).

**Card:** `kind: "question"`, `title`, `question`, `choices: [{ "key": "hair", "values": ["short", "long"] }, …]` (recommended value first; side-by-side mockups are one key, `option`, with one value per mockup) and `visual`: the page's complete HTML (under 200 KB).

**Visual page:** calls `TBPick.button(el, () => ({ choice, answer }))` on its pick button(s): `choice` maps every declared key to one of its values, `answer` is a one-line summary; `TBPick.disarm()` after the owner changes a part. The board injects `TBPick` and shows the page in a sandboxed frame with no access to the board, network or `claude.use`. Two taps send the pick; the board validates it, writes the `answer` entry with `choice` and rings the doorbell.

**On the answer:** `choice` must have exactly the declared keys, each with a declared value. Log it in the lap's `DECISIONS.md` as an owner answer with `choice` and the board URL. The visual in the picked state is the build target ([`ready-check.md`](../../loop-refine/references/ready-check.md) check 6): leave it on the done card; a new question round sets a new `visual`.
