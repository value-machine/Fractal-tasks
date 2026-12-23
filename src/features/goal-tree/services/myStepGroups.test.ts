import { describe, expect, it } from "vitest";
import type { GoalMyStep } from "@/features/goal-tree/types/goalTree.types";
import { countMySteps, describeMyStep, groupMySteps } from "./myStepGroups";

const step = (id: string, overrides: Partial<GoalMyStep> = {}): GoalMyStep =>
  ({
    id,
    title: id,
    leaf_type: null,
    claimed_by: null,
    child_count: 0,
    idle_days: 0,
    blocks_open: 0,
    goal_id: "g1",
    goal_title: "Goal one",
    goal_visibility: "public",
    claimed_by_me: false,
    blocked: false,
    waits_for: [],
    ...overrides,
  }) as GoalMyStep;

const steps = [
  step("blocked", { leaf_type: "human", blocked: true }),
  step("agent", { leaf_type: "agent" }),
  step("human", { leaf_type: "human" }),
  step("mine", { leaf_type: "agent", claimed_by: "Me", claimed_by_me: true }),
  step("other goal", { goal_id: "g2", goal_title: "Goal two" }),
  step("taken", { leaf_type: "human", claimed_by: "Bob" }),
];

const idsByGoal = (filter: Parameters<typeof groupMySteps>[1]): Record<string, string[]> =>
  Object.fromEntries(groupMySteps(steps, filter).map((g) => [g.id, g.steps.map((s) => s.id)]));

describe("myStepGroups", () => {
  it("should put actionable steps before stuck ones per goal when showing all", () => {
    expect(idsByGoal("all")).toEqual({
      g1: ["mine", "human", "agent", "blocked", "taken"],
      g2: ["other goal"],
    });
  });

  it("should drop goals without matching steps when a filter is on", () => {
    expect(idsByGoal("person")).toEqual({ g1: ["human"] });
    expect(idsByGoal("stuck")).toEqual({ g1: ["blocked", "taken"] });
  });

  it("should put a step that holds others up first when kinds are equal", () => {
    const [group] = groupMySteps([step("a"), step("b", { blocks_open: 2 })], "all");
    expect(group.steps.map((s) => s.id)).toEqual(["b", "a"]);
  });

  it("should count every step under exactly one filter when counting", () => {
    expect(countMySteps(steps)).toEqual({ all: 6, person: 1, agent: 3, stuck: 2 });
  });

  it("should say what a step needs when it is not marked for anyone", () => {
    expect(describeMyStep(step("a"))).toBe("To split");
    expect(describeMyStep(step("a", { child_count: 2 }))).toBe("All parts closed: check it");
    expect(describeMyStep(step("a", { leaf_type: "human" }))).toBeUndefined();
  });
});
