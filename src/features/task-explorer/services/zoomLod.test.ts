import { describe, expect, it } from "vitest";
import {
  mergeNeighbourhoods,
  placeNetwork,
} from "@/features/task-explorer/services/explorerNetwork";
import {
  focusCamera,
  zoomAt,
  type ZoomViewport,
} from "@/features/task-explorer/services/zoomCamera";
import {
  assignTiers,
  projectItems,
  windowsWanted,
} from "@/features/task-explorer/services/zoomLod";
import type { TaskExplorerNode } from "@/features/task-explorer/types/taskExplorer.types";

const node = (
  id: string,
  parent: string | null,
  extra: Partial<TaskExplorerNode> = {}
): TaskExplorerNode => ({
  id,
  parent_id: parent,
  title: id,
  status: "proposed",
  leaf_type: null,
  claimed_by: null,
  depth: 0,
  sibling_index: 0,
  child_count: 0,
  hidden_children: 0,
  idle_days: 0,
  blocks_open: 0,
  ...extra,
});

// A root with three parts; part "a" says it has two parts of its own that are not loaded yet.
const network = mergeNeighbourhoods([
  {
    focus_id: "r",
    path: [],
    nodes: [
      node("r", null, { child_count: 3 }),
      node("a", "r", { depth: 1, child_count: 2 }),
      node("b", "r", { depth: 1, sibling_index: 1 }),
      node("c", "r", { depth: 1, sibling_index: 2 }),
    ],
    stubs: [],
    edges: [],
  },
]);
const placed = placeNetwork(network, "r");
const viewport: ZoomViewport = { vw: 1280, vh: 900, w: 1128, h: 796, cx: 640, cy: 458 };

describe("assignTiers", () => {
  it("should give only the focused card its full text when it fills the screen", () => {
    const items = projectItems(placed, focusCamera(placed.get("a")!, viewport), viewport);
    const { full } = assignTiers(items, viewport, new Set());
    expect(full.map((i) => i.id)).toEqual(["a"]);
    expect(full[0].fade).toBe(1);
  });

  it("should draw the parts as title cards or plates when zoomed out to the whole", () => {
    const cam = zoomAt(focusCamera(placed.get("r")!, viewport), viewport, {
      px: 640,
      py: 458,
      z: 300,
    });
    const items = projectItems(placed, cam, viewport);
    const { full, title } = assignTiers(items, viewport, new Set());
    expect(full).toHaveLength(0);
    const parts = items.filter((i) => i.id !== "r").map((i) => i.tier);
    expect(parts.every((t) => t === "title" || t === "plate")).toBe(true);
    expect(title.length).toBeGreaterThan(0);
  });
});

describe("windowsWanted", () => {
  it("should ask for the window of a card drawn with text when its parts are not loaded", () => {
    const items = projectItems(placed, focusCamera(placed.get("a")!, viewport), viewport);
    assignTiers(items, viewport, new Set());
    expect(windowsWanted(items, network, new Map())).toEqual(["a"]);
    expect(windowsWanted(items, network, new Map([["a", 2]]))).toEqual([]);
  });
});
