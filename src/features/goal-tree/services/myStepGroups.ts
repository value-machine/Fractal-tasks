import type { GoalMyStep, GoalMyStepFilter } from "@/features/goal-tree/types/goalTree.types";

/** One goal on the person's list with its steps, the ones they can act on first. */
export interface MyStepGroup {
  id: string;
  title: string;
  visibility: GoalMyStep["goal_visibility"];
  steps: GoalMyStep[];
}

/** Someone else holds it, so it is not the person's to do next. */
const takenByOther = (step: GoalMyStep): boolean => step.claimed_by !== null && !step.claimed_by_me;

/**
 * Who a step is waiting for. A step that is not marked for a person or an agent yet still needs
 * thinking work, which is the agent's.
 */
const stepKind = (step: GoalMyStep): Exclude<GoalMyStepFilter, "all"> => {
  if (step.blocked || takenByOther(step)) return "stuck";
  return step.leaf_type === "human" ? "person" : "agent";
};

const KIND_ORDER = { person: 0, agent: 1, stuck: 2 } as const;

/** Claimed first, then the person's own, the agent's and the stuck ones; blockers before others. */
const compareSteps = (a: GoalMyStep, b: GoalMyStep): number =>
  Number(b.claimed_by_me) - Number(a.claimed_by_me) ||
  KIND_ORDER[stepKind(a)] - KIND_ORDER[stepKind(b)] ||
  b.blocks_open - a.blocks_open ||
  b.idle_days - a.idle_days;

/** How many steps each filter shows. */
export const countMySteps = (steps: GoalMyStep[]): Record<GoalMyStepFilter, number> => {
  const counts = { all: steps.length, person: 0, agent: 0, stuck: 0 };
  for (const step of steps) counts[stepKind(step)] += 1;
  return counts;
};

/** The steps that pass the filter, grouped by goal; goals keep the order they arrive in. */
export const groupMySteps = (steps: GoalMyStep[], filter: GoalMyStepFilter): MyStepGroup[] => {
  const groups = new Map<string, MyStepGroup>();
  for (const step of steps) {
    if (filter !== "all" && stepKind(step) !== filter) continue;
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

/** A few words on where a step stands; the row's pill already says human or agent. */
export const describeMyStep = (step: GoalMyStep): string | undefined => {
  if (step.claimed_by_me) return "Claimed by you";
  if (takenByOther(step)) return `Claimed by ${step.claimed_by}`;
  if (step.blocked) return "Blocked";
  if (step.leaf_type) return undefined;
  return step.child_count > 0 ? "All parts closed: check it" : "To split";
};
