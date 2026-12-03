/**
 * The window of the task network around one task (`GET /api/nodes/:id/neighbourhood`): the
 * task, its path up, a few levels down (at most NEIGHBOURHOOD_PER_PARENT children per task)
 * and the relations that touch it. Both explorer views open a tree one window at a time, so
 * no read grows with the size of the tree.
 */
export type TaskExplorerStatus = "proposed" | "reviewed" | "in_progress" | "done" | "overtaken";

export interface TaskExplorerNode {
  id: string;
  parent_id: string | null;
  title: string;
  status: TaskExplorerStatus;
  leaf_type: "agent" | "human" | null;
  claimed_by: string | null;
  /** Levels below the window's focus (the focus is 0, ancestors negative). */
  depth: number;
  /** Place among its visible siblings, oldest first. */
  sibling_index: number;
  child_count: number;
  /** Children that exist but are not in this window. */
  hidden_children: number;
  idle_days: number;
  blocks_open: number;
}

export interface TaskExplorerStub {
  id: string;
  parent_id: string | null;
  title: string;
  status: TaskExplorerStatus;
}

export interface TaskExplorerEdge {
  from_id: string;
  to_id: string;
  type: string;
}

export interface TaskNeighbourhood {
  focus_id: string;
  /** Ancestors of the focus, root first. */
  path: TaskExplorerNode[];
  nodes: TaskExplorerNode[];
  stubs: TaskExplorerStub[];
  edges: TaskExplorerEdge[];
}

/** Mirrors the server's NEIGHBOURHOOD_PER_PARENT: children per task in one window. */
export const EXPLORER_PER_PARENT = 24;
/** Levels below the focus each window loads: children, and their children as dots. */
export const EXPLORER_WINDOW_DEPTH = 2;

/** The two ways to explore a tree; the page keeps the choice in `?view=`. */
export type TaskExplorerView = "dive" | "mycelium";
export const TASK_EXPLORER_VIEWS: TaskExplorerView[] = ["dive", "mycelium"];

/** A task of the merged network, with its depth from the tree's root. */
export interface ExplorerTask extends TaskExplorerNode {
  /** Levels below the tree's root (the root is 0). */
  level: number;
}

/** Every window opened so far, merged: what the mycelium draws. */
export interface ExplorerNetwork {
  tasks: Map<string, ExplorerTask>;
  stubs: Map<string, TaskExplorerStub>;
  edges: TaskExplorerEdge[];
}

/** Where a task sits in the mycelium's frame, and how large it is drawn. */
export interface ExplorerPlacement {
  x: number;
  y: number;
  /** Shrinks by MYCELIUM_LEVEL_SCALE per level: each level is the same picture, smaller. */
  scale: number;
}

/** Each level is drawn this much smaller and closer than the one above (the fractal step). */
export const MYCELIUM_LEVEL_SCALE = 0.58;
/** Levels the frame may sit above the focus before it moves down (keeps WebGL precision). */
export const MYCELIUM_FRAME_LEVELS = 6;
/** Windows kept open at once; the oldest closes first, so memory stays bounded. */
export const MYCELIUM_MAX_WINDOWS = 40;
