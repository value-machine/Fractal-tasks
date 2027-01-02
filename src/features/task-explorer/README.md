# task-explorer

## Purpose

Two ways to explore a tree of tasks that keep working however large it grows. **Zoom view** (the task page, `/nodes/:id`): the task fills the screen as a card; zooming out, as on a whiteboard, shows where it sits: the threads to its parts and its parent, smaller cards, then plates and dots, a living mycelium. Tapping any task flies to it. **Dive** (`/nodes/:id/explore`): a task and its parts as tiles; tapping a part zooms into it, one level at a time. Colour shows who is on a task, done, or holding others up; relations are dashed threads; the person's own tasks are ringed and the path to the focused task is lit. Read-only, like the goal tree.

## Structure

| Layer      | Path                                                         | Purpose                                                                                                         |
| ---------- | ------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------- |
| Types      | `types/taskExplorer.types.ts`                                | API shape of `GET /api/nodes/:id/neighbourhood`, the merged network, placements and zoom limits                 |
| Services   | `services/taskExplorerApiService.ts`                         | Reads one window through the shared `fetchPointAtJson`                                                          |
| Services   | `services/explorerNetwork.ts`                                | Merges windows, finds the root, places every task by its path (deterministic fractal layout)                    |
| Services   | `services/zoomCamera.ts`                                     | Camera maths: fill and fit cameras, zoom at a point, pan clamp, the van Wijk–Nuij flight                        |
| Services   | `services/zoomLod.ts`                                        | Level of detail: projects tasks to the screen, gives each a tier (full card, title card, plate, dot), data LOD  |
| Services   | `services/zoomDraw.ts`                                       | Canvas 2D drawing of threads, relations, dots, plates and labels                                                |
| Services   | `services/zoomStage.ts`                                      | The stage engine (plain TS): frame loop, input (wheel, drag, pinch, tap, keys), settle, flights, card placement |
| Hooks      | `hooks/useTaskNeighbourhood.ts`                              | TanStack Query reads of one window or several (`taskExplorerKeys`)                                              |
| Hooks      | `hooks/useZoomNetwork.ts`, `hooks/useZoomStage.ts`           | Loaded windows (focus, root, requested; at most 60) and their placement; runs the engine for a view             |
| Components | `components/TaskZoomView.tsx`, `components/TaskDiveView.tsx` | The two views                                                                                                   |

Pages (thin): `src/pages/goal-tree/GoalNodePage.tsx` renders the zoom view with the goal tree's card as each task's body; `GoalExplorePage.tsx` renders the dive.

## Dependencies

- Edge Function `point-at`: `GET /api/nodes/:id/neighbourhood?depth=` (`Store.neighbourhood`): the task, its path up, up to 3 levels down with at most 24 children per task (the rest as `hidden_children`), and the relations touching them (far ends as stubs). Private tasks stay private; `unseen_open_child_count` says how many open steps others keep private.
- No drawing library: Canvas 2D and DOM only. Kit: `Button`, `Alert`.

## Decisions

- No read grows with the tree: every request is one bounded window, and the client merges the windows it has opened (at most 60; the focus's and the root's are always kept).
- A task's place depends only on its path (its slot in the parent's fan, 0.3 of the parent's size, a little organic noise from its id), never on what else is loaded, so loading more never moves what is drawn.
- Level of detail like games: at most 3 full cards and 36 title cards are DOM; everything else is canvas (plates, then dots, then nothing). A task drawn with text whose parts are not loaded asks for its window, 4 at a time after the camera rests.
- Owner decisions 2026-12-07: the Sigma.js mycelium and its `sigma` / `graphology` dependencies are replaced by our own renderer with the same look. Title cards reflow to their size, but keep their layout and scale while the camera moves (no layout every frame); a title clamps to the lines that fit its card, so cut-off text always ends in "…"; the line count is recomputed only on resize (owner request 2026-12-07). Scrolling up at the top of a card stops; it never zooms. Level scale 0.3 so cards never overlap.
- Input as on whiteboards: the wheel zooms at the pointer outside the open card and scrolls inside it (ctrl or a pinch always zooms); the wheel stops where the card under the pointer fills the screen; a card that nearly fills the screen after zooming in settles to fill it and becomes the focus (URL replaced). Fixed buttons: in, out, back to this task, whole tree; keys `+` `-` `0`.
- Colours come from theme tokens read with `getComputedStyle` (a canvas cannot read CSS variables). The ground is always dark (`dark` scope); cards keep the site theme.
- The dive uses React Router view transitions (`viewTransition` links, `view-transition-name` per task), so it degrades to plain navigation where the browser has no View Transitions.
- The arrow in the top bar leads where the page says (`back`); this feature does not know the lists a task is opened from (v0.44.0).
