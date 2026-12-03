import {
  EXPLORER_PER_PARENT,
  MYCELIUM_FRAME_LEVELS,
  MYCELIUM_LEVEL_SCALE,
  type ExplorerNetwork,
  type ExplorerPlacement,
  type ExplorerTask,
  type TaskNeighbourhood,
} from "@/features/task-explorer/types/taskExplorer.types";

/**
 * Merges opened windows into one network. Later windows win for the same task, so a task's
 * state is the freshest any window has.
 */
export function mergeNeighbourhoods(windows: TaskNeighbourhood[]): ExplorerNetwork {
  const tasks = new Map<string, ExplorerTask>();
  const stubs: ExplorerNetwork["stubs"] = new Map();
  for (const w of windows) {
    const focusLevel = w.path.length;
    w.path.forEach((n, i) => {
      // A path ancestor only knows one child; keep a fuller copy from another window.
      if (!tasks.has(n.id)) tasks.set(n.id, { ...n, level: i });
    });
    for (const n of w.nodes) tasks.set(n.id, { ...n, level: focusLevel + n.depth });
    for (const s of w.stubs) stubs.set(s.id, s);
  }
  for (const id of tasks.keys()) stubs.delete(id);
  return { tasks, stubs, edges: uniqueEdges(windows) };
}

function uniqueEdges(windows: TaskNeighbourhood[]): ExplorerNetwork["edges"] {
  const byKey = new Map<string, ExplorerNetwork["edges"][number]>();
  for (const e of windows.flatMap((w) => w.edges))
    byKey.set(`${e.from_id}|${e.type}|${e.to_id}`, e);
  return [...byKey.values()];
}

/** The ancestors of a task that the network holds, nearest first. */
export function ancestorsOf(network: ExplorerNetwork, id: string): ExplorerTask[] {
  const out: ExplorerTask[] = [];
  let parent = network.tasks.get(id)?.parent_id;
  while (parent) {
    const p = network.tasks.get(parent);
    if (!p) break;
    out.push(p);
    parent = p.parent_id;
  }
  return out;
}

/**
 * The task the mycelium is drawn from. The current frame stays while the focus is under it and
 * at most MYCELIUM_FRAME_LEVELS deeper, so the picture does not jump on every step; otherwise
 * the frame moves to the focus's ancestor half that distance up.
 */
export function chooseFrame(
  network: ExplorerNetwork,
  focusId: string,
  current: string | null
): string {
  const focus = network.tasks.get(focusId);
  if (!focus) return focusId;
  const up = ancestorsOf(network, focusId);
  const keep = current && (current === focusId || up.some((a) => a.id === current));
  const frame = keep ? network.tasks.get(current) : undefined;
  if (frame && focus.level - frame.level <= MYCELIUM_FRAME_LEVELS) return frame.id;
  const steps = Math.min(up.length, Math.floor(MYCELIUM_FRAME_LEVELS / 2));
  return steps ? up[steps - 1].id : focusId;
}

/** A stable number in [0, 1) from a task id, for the organic wobble. */
export function idNoise(id: string, salt = 0): number {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return ((h >>> 0) % 100000) / 100000;
}

interface Wedge {
  x: number;
  y: number;
  scale: number;
  from: number;
  to: number;
}

/**
 * Places every task under the frame. A task's place depends only on its path from the frame
 * (each child gets a slot of its parent's wedge by its sibling index, a level further out and
 * MYCELIUM_LEVEL_SCALE smaller), so places never depend on what else is loaded: opening more
 * of the tree adds tasks without moving the ones already drawn.
 */
export function placeNetwork(
  network: ExplorerNetwork,
  frameId: string
): Map<string, ExplorerPlacement> {
  const children = childrenIndex(network);
  const placed = new Map<string, ExplorerPlacement>();
  const queue: [string, Wedge][] = [[frameId, { x: 0, y: 0, scale: 1, from: 0, to: Math.PI * 2 }]];
  for (let head = 0; head < queue.length; head++) {
    const [id, w] = queue[head];
    placed.set(id, { x: w.x, y: w.y, scale: w.scale });
    const parent = network.tasks.get(id);
    const kids = children.get(id);
    if (parent && kids) for (const k of kids) queue.push([k.id, childWedge(parent, k, w)]);
  }
  return placed;
}

function childrenIndex(network: ExplorerNetwork): Map<string, ExplorerTask[]> {
  const children = new Map<string, ExplorerTask[]>();
  for (const t of network.tasks.values()) {
    if (!t.parent_id) continue;
    const list = children.get(t.parent_id) ?? [];
    list.push(t);
    children.set(t.parent_id, list);
  }
  return children;
}

/** A child's slot of its parent's wedge: by sibling index, a level out and smaller. */
function childWedge(parent: ExplorerTask, child: ExplorerTask, w: Wedge): Wedge {
  const more = parent.child_count > EXPLORER_PER_PARENT ? 1 : 0;
  const slots = Math.max(1, Math.min(parent.child_count, EXPLORER_PER_PARENT) + more);
  const slice = (w.to - w.from) / slots;
  const slot = Math.min(child.sibling_index, slots - 1);
  const angle = w.from + (slot + 0.5) * slice + (idNoise(child.id) - 0.5) * slice * 0.5;
  const reach = w.scale * (0.85 + idNoise(child.id, 7) * 0.3);
  const width = Math.min(Math.PI, slice * 1.3);
  return {
    x: w.x + Math.cos(angle) * reach,
    y: w.y + Math.sin(angle) * reach,
    scale: w.scale * MYCELIUM_LEVEL_SCALE,
    from: angle - width / 2,
    to: angle + width / 2,
  };
}
