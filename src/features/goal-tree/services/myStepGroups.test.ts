import { describe, expect, it } from "vitest";
import type { GoalMyStep } from "@/features/goal-tree/types/goalTree.types";
import { describeMyStep, splitMySteps, type FoldedSteps } from "./myStepGroups";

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

const idsByGoal = ({ groups }: FoldedSteps): Record<string, string[]> =>
  Object.fromEntries(groups.map((g) => [g.id, g.steps.map((s) => s.id)]));

describe("myStepGroups", () => {
  it("should put every step in exactly one part when splitting", () => {
    const { person, agent, waiting } = splitMySteps(steps);
    expect(person.map((s) => s.id)).toEqual(["human"]);
    expect(idsByGoal(agent)).toEqual({ g1: ["mine", "agent"], g2: ["other goal"] });
    expect(idsByGoal(waiting)).toEqual({ g1: ["blocked", "taken"] });
    expect([person.length, agent.count, waiting.count]).toEqual([1, 3, 2]);
  });

  it("should raise the agent count when a task that is not split yet is added", () => {
    const before = splitMySteps(steps).agent.count;
    expect(splitMySteps([...steps, step("errand")]).agent.count).toBe(before + 1);
  });

  it("should count a step as waiting when the person claimed it but it is blocked", () => {
    const claimed = step("a", { leaf_type: "human", claimed_by_me: true, blocked: true });
    expect(splitMySteps([claimed]).person).toEqual([]);
    expect(describeMyStep(claimed)).toBe("Blocked");
  });

  it("should put a claimed step first and then one that holds others up, then the longest idle when ordering", () => {
    const human = { leaf_type: "human" } as const;
    const { person } = splitMySteps([
      step("a", human),
      step("idle", { ...human, idle_days: 9 }),
      step("b", { ...human, blocks_open: 2 }),
      step("c", { ...human, claimed_by: "Me", claimed_by_me: true }),
    ]);
    expect(person.map((s) => s.id)).toEqual(["c", "b", "idle", "a"]);
  });

  it("should say what a step needs when it is not marked for anyone", () => {
    expect(describeMyStep(step("a", { needs_split: true }))).toBe("To split");
    expect(describeMyStep(step("a", { needs_split: false }))).toBe("Not decided who does it");
    expect(describeMyStep(step("a"))).toBe("Not decided who does it");
    expect(describeMyStep(step("a", { child_count: 2 }))).toBe("All parts closed: check it");
    expect(describeMyStep(step("a", { leaf_type: "human" }))).toBeUndefined();
  });
});
