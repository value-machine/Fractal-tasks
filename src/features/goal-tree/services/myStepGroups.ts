import type { GoalMyStep } from "@/features/goal-tree/types/goalTree.types";

/** One goal on the person's list with its steps. */
export interface MyStepGroup {
  id: string;
  title: string;
  visibility: GoalMyStep["goal_visibility"];
  steps: GoalMyStep[];
}

/** Someone else holds it, so it is not the person's to do next. */
const takenByOther = (step: GoalMyStep): boolean => step.claimed_by !== null && !step.claimed_by_me;

type StepKind = "person" | "agent" | "waiting";

/**
 * Who a step is waiting for. A step that is not marked for a person or an agent yet still needs
 * thinking work (splitting it, or proposing who does it), which is the agent's.
 */
const stepKind = (step: GoalMyStep): StepKind => {
  if (step.blocked || takenByOther(step)) return "waiting";
  return step.leaf_type === "human" ? "person" : "agent";
};

/** Claimed first, then the ones that hold others up, then the longest idle. */
const compareSteps = (a: GoalMyStep, b: GoalMyStep): number =>
  Number(b.claimed_by_me) - Number(a.claimed_by_me) ||
  b.blocks_open - a.blocks_open ||
  b.idle_days - a.idle_days;

/** Steps grouped by goal; goals keep the order they arrive in. */
const groupByGoal = (steps: GoalMyStep[]): MyStepGroup[] => {
  const groups = new Map<string, MyStepGroup>();
  for (const step of steps) {
    const group = groups.get(step.goal_id) ?? {
      id: step.goal_id,
      title: step.goal_title,
      visibility: step.goal_visibility,
      steps: [],
    };
    group.steps.push(step);
    groups.set(step.goal_id, group);
  }
  for (const group of groups.values()) group.steps.sort(compareSteps);
  return [...groups.values()];
};

/** Steps that are out of sight until asked for: how many, and which per goal. */
export interface FoldedSteps {
  count: number;
  groups: MyStepGroup[];
}

/**
 * What the person can do now as one list, and apart from it what is ready for their agent and
 * what waits. Every step lands in exactly one of the three.
 */
export const splitMySteps = (
  steps: GoalMyStep[]
): { person: GoalMyStep[]; agent: FoldedSteps; waiting: FoldedSteps } => {
  const ofKind = (kind: StepKind) => steps.filter((step) => stepKind(step) === kind);
  const fold = (kind: StepKind): FoldedSteps => {
    const matching = ofKind(kind);
    return { count: matching.length, groups: groupByGoal(matching) };
  };
  return {
    person: ofKind("person").sort(compareSteps),
    agent: fold("agent"),
    waiting: fold("waiting"),
  };
};

/** A few words on where a folded step stands; the row's pill already says human or agent. */
export const describeMyStep = (step: GoalMyStep): string | undefined => {
  if (step.blocked) return "Blocked";
  if (step.claimed_by_me) return "Claimed by you";
  if (takenByOther(step)) return `Claimed by ${step.claimed_by}`;
  if (step.leaf_type) return undefined;
  if (step.child_count > 0) return "All parts closed: check it";
  return step.needs_split ? "To split" : "Not decided who does it";
};
