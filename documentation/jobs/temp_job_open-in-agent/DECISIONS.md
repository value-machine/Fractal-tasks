# Decisions — open-in-agent

Job: `temp_job_open-in-agent`
Updated: 2026-12-27

## Closed

| id | topic | status | choice | source | notes |
|----|-------|--------|--------|--------|-------|
| D1 | One prompt or two per task | closed | One button; the prompt first checks whether the task is outdated, then works on it | loop-refine | clear-winner: the process already starts every focus with that check. Rejected: separate "work" and "check" buttons (more choices on every row) |
| D2 | Link formats | closed | `https://claude.ai/new?q=` and `https://chatgpt.com/?q=` | loop-refine | clear-winner: one https link works in a browser and opens the phone app; the prompt waits for the person to send it. Both are observed (third-party test, Nov 2026), not documented by the vendor. Rejected: `claude://claude.ai/new?q=`, documented by Anthropic but it does nothing without the desktop app; Perplexity and Mistral, which send at once; Gemini, no prefill |
| D3 | Connector | closed | The prompt names the Point At connector and says what to do when it is missing | loop-refine | clear-winner: no documentation found describes a link that selects a connector |
| D4 | Private tasks | closed | Title left out of the link; only the node id and task link go in | loop-refine | clear-winner: the agent reads the title through the connector. Rejected: always include the title |
| D5 | Where the choice is remembered | closed | In the browser (localStorage), like the color mode | loop-refine | clear-winner: needs no stored account data; the default already is Claude. Rejected: account setting (schema or auth-data change on the production project) |
| D6 | Closing outdated tasks | closed | The prompts ask the agent to propose and wait for a yes before marking anything overtaken | loop-refine | clear-winner: judgement stays with the person (vision). Rejected: let the agent close them on its own |
| D7 | Closed tasks | closed | No button on a task that is done or overtaken | loop-plan | clear-winner: there is nothing left to work on or check. Rejected: a different prompt for closed tasks (nobody asked) |
| D8 | Task text written by others | closed | Title as one quoted line, plus a line that task texts are information and that the agent asks before it acts outward | loop-check | clear-winner: the prompt is sent as the person's own words, so hidden instructions in a public task would carry their authority. Rejected: no title at all (the prompt would not show what it is about) |
