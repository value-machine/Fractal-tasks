# task-explorer

## Purpose

Two ways to explore a tree of tasks that keep working however large it grows. **Dive**: a task and its parts as tiles; tapping a part zooms into it (the tile morphs into the next page's header), so a tree is walked one level at a time, as deep as it goes. **Mycelium**: the tree drawn as a living network on a WebGL canvas, every level the same picture, smaller; tapping a task glides into it and grows its parts, without moving anything already drawn. Colour shows who is on a task, done, or holding others up; tasks fade when nothing happened for a while; relations are coloured threads. Read-only, like the goal tree.

## Structure

| Layer      | Path                                                              | Purpose                                                                                                   |
| ---------- | ----------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Types      | `types/taskExplorer.types.ts`                                     | API shape of `GET /api/nodes/:id/neighbourhood`, the merged network, placements, view names and limits    |
| Services   | `services/taskExplorerApiService.ts`                              | Reads one window through the shared `fetchPointAtJson`                                                    |
| Services   | `services/explorerNetwork.ts`                                     | Merges opened windows, chooses the frame, places tasks by their path (deterministic fractal layout)       |
| Services   | `services/myceliumGraph.ts`                                       | Builds the graphology graph: sizes, colours from the palette, stillness fade, threads, relation stubs     |
| Hooks      | `hooks/useTaskNeighbourhood.ts`                                   | TanStack Query reads of one window or several (`taskExplorerKeys`)                                        |
| Hooks      | `hooks/useMyceliumNetwork.ts`, `hooks/useMyceliumCanvas.ts`       | Keeps the opened windows (last 40) and their placements; runs Sigma, hover highlight and the camera glide |
| Components | `components/TaskDiveView.tsx`, `components/TaskMyceliumView.tsx`  | The two views                                                                                             |

Page (thin): `src/pages/goal-tree/GoalExplorePage.tsx` at `/nodes/:id/explore?view=dive|mycelium`, linked as "Explore" from a task's page.

## Dependencies

- Edge Function `point-at`: `GET /api/nodes/:id/neighbourhood?depth=` (`Store.neighbourhood`): the task, its path up, up to 3 levels down with at most 24 children per task (the rest as `hidden_children`), and the relations touching them (far ends as stubs). Private goals stay private.
- `sigma` 3.0.2 (MIT) and `graphology` 0.26.0 (MIT) for the WebGL canvas. Owner decision 2026-12-03 (Sigma.js over a hand-written canvas or React Flow). Pinned to 3.x: 4.0 was a new major with an unfamiliar API.
- Kit: `SegmentedControl`, `Spinner`; the dive reuses the goal tree's query-state wrapper.

## Decisions

- No read grows with the tree: every request is one bounded window, and the client merges the windows it has opened. The mycelium keeps the last 40 windows, so memory stays bounded however far someone wanders.
- A task's place depends only on its path (its sibling slot in the parent's wedge, a level further out, 0.58 smaller), never on what else is loaded, so opening more of the tree never moves what is drawn.
- The frame (the task drawn at the centre at full size) stays while the focus is at most 6 levels below it, then moves down; this keeps WebGL coordinates precise at any depth.
- Colours come from theme tokens read with `getComputedStyle` (WebGL cannot read CSS variables). The canvas is always dark (`dark` scope), so the network glows.
- Titles on the canvas are cut at 56 characters; the full title shows above the canvas on hover. Sigma's default hover box is replaced by a plain label, which reads on the dark canvas.
- The dive uses React Router view transitions (`viewTransition` links, `view-transition-name` per task), so it degrades to plain navigation where the browser has no View Transitions.
- Sigma loads only on the mycelium view (lazy), so the rest of the site does not carry WebGL code.
