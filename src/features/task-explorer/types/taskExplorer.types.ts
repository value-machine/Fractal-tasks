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
  /** Open steps other people keep private: a number, never what or whose. */
  unseen_open_child_count?: number;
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

/** A task of the merged network, with its depth from the tree's root. */
export interface ExplorerTask extends TaskExplorerNode {
  /** Levels below the tree's root (the root is 0). */
  level: number;
}

/** Every window opened so far, merged: what the zoom view draws. */
export interface ExplorerNetwork {
  tasks: Map<string, ExplorerTask>;
  stubs: Map<string, TaskExplorerStub>;
  edges: TaskExplorerEdge[];
}

/** Where a task sits in its tree's world, and how large it is drawn. */
export interface ExplorerPlacement {
  x: number;
  y: number;
  /** Shrinks by ZOOM_LEVEL_SCALE per level: each level is the same picture, smaller. */
  scale: number;
  /** The direction it grew in from its parent (radians); its own parts fan out around it. */
  dir: number;
}

/**
 * Each level is drawn this much smaller than the one above. Cards need more room than dots:
 * at 0.58 (the old mycelium) cards overlapped as soon as dots became cards (zoom preview, 2026-12-07).
 */
export const ZOOM_LEVEL_SCALE = 0.3;
/** A card's long side, in units of its task's scale; its short side follows the screen's shape. */
export const ZOOM_CARD_LONG = 1;
/** Windows kept open at once; the least recently needed closes first, so memory stays bounded. */
export const ZOOM_MAX_WINDOWS = 60;
/** Cards with real text at once: full cards (whole task) and title cards (title only). */
export const ZOOM_FULL_CAP = 3;
export const ZOOM_TITLE_CAP = 36;

/** Marks the open card's scrolling body: the wheel there scrolls the card instead of zooming. */
export const ZOOM_SCROLL_ATTR = "data-zoom-scroll";
