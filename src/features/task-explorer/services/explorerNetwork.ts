import {
  EXPLORER_PER_PARENT,
  ZOOM_LEVEL_SCALE,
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

/** The root of the tree a task belongs to, as far as the network knows it. */
export function rootOf(network: ExplorerNetwork, id: string): string {
  const up = ancestorsOf(network, id);
  return up.length ? up[up.length - 1].id : id;
}

/** A stable number in [0, 1) from a task id, for the organic wobble. */
export function idNoise(id: string, salt = 0): number {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return ((h >>> 0) % 100000) / 100000;
}

/** How wide a fan of k parts is drawn around the direction its parent grew in (radians). */
const fanWidth = (k: number): number => Math.min(2.6, 0.7 * Math.min(k, 7));

/**
 * Places every task under the root. A task's place depends only on its path from the root (its
 * sibling slot in its parent's fan, one level out and ZOOM_LEVEL_SCALE smaller), so places never
 * depend on what else is loaded: opening more of the tree adds tasks without moving the ones
 * already drawn. The fans are narrow enough that cards of any screen shape never overlap.
 */
export function placeNetwork(
  network: ExplorerNetwork,
  rootId: string
): Map<string, ExplorerPlacement> {
  const children = childrenIndex(network);
  const placed = new Map<string, ExplorerPlacement>([[rootId, { x: 0, y: 0, scale: 1, dir: 0 }]]);
  const queue = [rootId];
  for (let head = 0; head < queue.length; head++) {
    const id = queue[head];
    const parent = network.tasks.get(id);
    const at = placed.get(id) as ExplorerPlacement;
    for (const child of (parent && children.get(id)) || []) {
      placed.set(child.id, childPlace(parent as ExplorerTask, child, at));
      queue.push(child.id);
    }
  }
  return placed;
}

/** How many tasks of each parent the network holds (to know which windows still have to open). */
export function loadedChildCounts(network: ExplorerNetwork): Map<string, number> {
  const counts = new Map<string, number>();
  for (const t of network.tasks.values())
    if (t.parent_id) counts.set(t.parent_id, (counts.get(t.parent_id) ?? 0) + 1);
  return counts;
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

/** A child's place: its slot of the parent's fan by sibling index, a level out and smaller. */
function childPlace(parent: ExplorerTask, child: ExplorerTask, at: ExplorerPlacement) {
  const more = parent.child_count > EXPLORER_PER_PARENT ? 1 : 0;
  const slots = Math.max(1, Math.min(parent.child_count, EXPLORER_PER_PARENT) + more);
  const isRoot = !parent.parent_id;
  const width = isRoot ? Math.PI * 2 : fanWidth(slots);
  const from = isRoot ? -Math.PI / 2 - width / (2 * slots) : at.dir - width / 2;
  const slot = Math.min(child.sibling_index, slots - 1);
  const angle =
    from + ((slot + 0.5) * width) / slots + (idNoise(child.id) - 0.5) * (width / slots) * 0.12;
  const reach = at.scale * (isRoot ? 1.12 : 1) * (0.97 + idNoise(child.id, 7) * 0.08);
  return {
    x: at.x + Math.cos(angle) * reach,
    y: at.y + Math.sin(angle) * reach,
    scale: at.scale * ZOOM_LEVEL_SCALE,
    dir: angle,
  };
}
