import { describe, expect, it } from "vitest";
import { knownGoalDetail } from "@/features/goal-tree/services/knownGoal";

const task = { id: "t1", title: "Call the venue" };

describe("knownGoalDetail", () => {
  it.each([
    ["a search or role list", [task]],
    ["a goal tile's parts", [{ id: "r1", children: [task] }]],
    ["the person's steps", { private_goals: [], claimed: [], steps: [task] }],
    ["the person's private goals", { private_goals: [task], claimed: [], steps: [] }],
    ["another task's page", { node: { id: "p1" }, children: [{ id: "c1", children: [task] }] }],
  ])("should find the task when it is in %s", (_where, answer) => {
    expect(knownGoalDetail([undefined, answer], "t1")?.node).toEqual(task);
  });

  it("should take the first answer when several hold the task", () => {
    const fresh = { ...task, title: "Call the venue today" };
    expect(knownGoalDetail([[fresh], [task]], "t1")?.node).toEqual(fresh);
  });

  it("should not use an ancestor or relation when that is all it finds", () => {
    const answer = { node: { id: "p1" }, children: [], ancestors: [task], relations: [task] };
    expect(knownGoalDetail([answer], "t1")).toBeUndefined();
  });
});
