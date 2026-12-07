import { describe, expect, it } from "vitest";
import {
  loadedChildCounts,
  mergeNeighbourhoods,
  rootOf,
  placeNetwork,
} from "@/features/task-explorer/services/explorerNetwork";
import type {
  TaskExplorerNode,
  TaskNeighbourhood,
} from "@/features/task-explorer/types/taskExplorer.types";

const node = (
  id: string,
  parent: string | null,
  extra: Partial<TaskExplorerNode> & { depth: number }
): TaskExplorerNode => ({
  id,
  parent_id: parent,
  title: id,
  status: "proposed",
  leaf_type: null,
  claimed_by: null,
  sibling_index: 0,
  child_count: 0,
  hidden_children: 0,
  idle_days: 0,
  blocks_open: 0,
  ...extra,
});

// Shapes follow the API contract (supabase/functions/_shared/pointAt/neighbourhood.ts).
const rootWindow: TaskNeighbourhood = {
  focus_id: "r",
  path: [],
  nodes: [
    node("r", null, { depth: 0, child_count: 2 }),
    node("a", "r", { depth: 1, child_count: 1 }),
    node("b", "r", { depth: 1, sibling_index: 1 }),
    node("a1", "a", { depth: 2, child_count: 1, hidden_children: 1 }),
  ],
  stubs: [{ id: "a", parent_id: "r", title: "a", status: "proposed" }],
  edges: [{ from_id: "b", to_id: "a", type: "blocked_by" }],
};
const deeperWindow: TaskNeighbourhood = {
  focus_id: "a1",
  path: [
    node("r", null, { depth: -2, child_count: 2 }),
    node("a", "r", { depth: -1, child_count: 1 }),
  ],
  nodes: [node("a1", "a", { depth: 0, child_count: 1 }), node("a1x", "a1", { depth: 1 })],
  stubs: [],
  edges: [{ from_id: "b", to_id: "a", type: "blocked_by" }],
};

describe("mergeNeighbourhoods", () => {
  it("should keep each task and relation once when windows overlap", () => {
    const net = mergeNeighbourhoods([rootWindow, deeperWindow]);
    expect([...net.tasks.keys()].sort()).toEqual(["a", "a1", "a1x", "b", "r"]);
    expect(net.tasks.get("a1x")?.level).toBe(3);
    expect(net.edges).toHaveLength(1);
    expect(net.stubs.size).toBe(0);
  });
});

describe("placeNetwork", () => {
  it("should keep placed tasks where they were when another window opens", () => {
    const before = placeNetwork(mergeNeighbourhoods([rootWindow]), "r");
    const after = placeNetwork(mergeNeighbourhoods([rootWindow, deeperWindow]), "r");
    for (const [id, p] of before) expect(after.get(id)).toEqual(p);
    expect(after.has("a1x")).toBe(true);
  });

  it("should draw each level smaller than its parent when tasks are nested", () => {
    const placed = placeNetwork(mergeNeighbourhoods([rootWindow, deeperWindow]), "r");
    const scales = ["r", "a", "a1", "a1x"].map((id) => placed.get(id)?.scale ?? 0);
    expect(scales.every((s, i) => i === 0 || s < scales[i - 1])).toBe(true);
  });
});

describe("rootOf", () => {
  it("should find the tree's root when the network holds the path up", () => {
    expect(rootOf(mergeNeighbourhoods([deeperWindow]), "a1x")).toBe("r");
  });
});

describe("loadedChildCounts", () => {
  it("should count only the children the network holds when windows are partial", () => {
    const counts = loadedChildCounts(mergeNeighbourhoods([deeperWindow]));
    expect(counts.get("r")).toBe(1);
    expect(counts.get("a1")).toBe(1);
  });
});
