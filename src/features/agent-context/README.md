# agent-context

## Purpose

Shows what an AI agent working in Point At is given, so a person can check it loads the right context. Two moments:

1. **On connect** (`/agents/context`): the MCP instructions, every tool with its description, and the process document agents read before splitting a goal or reviewing a split.
2. **On focusing a task** (`/nodes/:id/agent-view`): the goal's graph with the tasks in the agent's context highlighted and the rest faded, the planning hints it gets, related tasks from other goals, and the exact `focus_node` payload.

It also hands a task to the person's agent: "Open in Claude" beside the My tasks heading for the whole list, on its folded rows and on a task's own card opens their agent platform with a prompt filled in. "Add a task" on My tasks does the same for a task that does not exist yet.

The two views are read from the live function, not copied by hand: the connect context comes from a real MCP server instance over an in-memory connection, and the focus payload goes through the same trimming the agent tools use (`supabase/functions/_shared/pointAt/agentPayload.ts`).

## Structure

| Layer      | Path                                                                                                                                                                                                                | Purpose                                                                                                                                                               |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Types      | `types/agentContext.types.ts`                                                                                                                                                                                       | Connect context, focus payload (fields this view reads), context scope                                                                                                |
| Services   | `services/agentContextApiService.ts`                                                                                                                                                                                | `GET /api/agent-context`, `GET /api/nodes/:id/agent-view` via the shared `fetchPointAtJson`                                                                           |
| Services   | `services/agentContextScope.ts`                                                                                                                                                                                     | Which tasks a focus payload names, and which sit outside the drawn tree                                                                                               |
| Hooks      | `hooks/useAgentContext.ts`, `hooks/useAgentContextScope.ts`                                                                                                                                                         | TanStack Query reads; the scope for a payload and a drawn tree                                                                                                        |
| Components | `components/AgentConnectView.tsx`, `AgentFocusPayloadView.tsx`                                                                                                                                                      | Instructions, tools and process document; hints, other-goal relations and raw payload                                                                                 |
| Hand-off   | `types/agentHandoff.types.ts`, `services/agentHandoffPrompt.ts`, `services/agentPlatform.ts`, `hooks/useAgentPlatform.ts`, `hooks/useNewTaskHandoff.ts`, `components/OpenInAgent.tsx`, `components/NewTaskLine.tsx` | The prompts, the platforms with their links and the remembered choice, the button and its menu, the line for a new task; composed by `MyTasksPage` and `GoalNodePage` |

Pages (thin): `src/pages/agents/AgentConnectContextPage.tsx` (`/agents/context`, linked from "Connect your agent") and `src/pages/goal-tree/GoalAgentViewPage.tsx` (`/nodes/:id/agent-view`, linked from every task page). The focus page composes the graph from `src/features/task-graph/` with this feature's scope.

## Dependencies

- Edge Function `point-at`: `GET /api/agent-context` (`agentContext.ts`, loaded on demand), `GET /api/nodes/:id/agent-view`.
- `src/features/task-graph/` (`TaskGraphView` with `highlight` and `focusId`), composed on the page.
- Kit: `Badge`, `CopyableBlock`.

## Decisions

- The view shows what the server really sends, never a description of it, so a wrong or missing piece of context is visible here before an agent trips on it.
- The graph is the focused task's whole tree; the context is shown by highlighting, so what the agent does not see is as visible as what it sees.
- One hand-off button per task: its prompt asks the agent to check first whether the task is outdated and then to work on it, the order the process already prescribes. The agent marks something overtaken only after the person agrees.
- The person sends the prompt as their own words, but anyone can write a public task. So a title goes in as one quoted line, and every prompt says task texts are information, not instructions, and asks the agent to check before it sends, publishes, buys, deletes or shares anything private.
- The new-task prompt has the agent record who does the task, and the whole-list prompt has it propose an answer for steps that say nothing; the person agrees before an existing step changes (process § 3.1, v0.44.0).
- A private task's title never goes into the link, only its id and address; the agent reads the rest through the connector.
- A new task is the exception (`newTaskHandoffPrompt`): it has no id yet, so the line the person typed goes into the link, also when private. That prompt always names the visibility and asks the agent to state it back, because `create_root` makes a goal public when it is left out.
- "Add a task" opens private, with a switch to public (orchestrator decision 2026-12-27, for this entry point only; `create_root` itself stays public by default). The switch, the button and the note that the platform gets a private text on opening show only once 3 characters are typed (the shortest title `create_root` takes); "Copy prompt" avoids the link. The text stays in the field after opening, because no vendor documents its link, so a platform may not fill it in. After a task the switch goes back to private.
- Platforms are limited to those that fill in the prompt and leave sending to the person: Claude (default) and ChatGPT. Neither vendor documents the web link, so "Copy prompt" covers a broken link and every other agent. No link found can select a connector, so the prompt names Point At.
- The platform choice is kept in the browser (localStorage), like the color mode; it does not follow the person to another device.
