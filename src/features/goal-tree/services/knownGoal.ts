import type { GoalNodeDetail, GoalNodeSummary } from "@/features/goal-tree/types/goalTree.types";

/** Fields of the read API's answers that hold full task summaries (ancestors and relations don't). */
const SUMMARY_FIELDS = ["node", "children", "steps", "claimed", "private_goals"] as const;

const findSummary = (data: unknown, id: string): GoalNodeSummary | null => {
  if (!data || typeof data !== "object") return null;
  if (Array.isArray(data)) {
    for (const item of data) {
      const found = findSummary(item, id);
      if (found) return found;
    }
    return null;
  }
  if ("id" in data && data.id === id) return data as GoalNodeSummary;
  return findSummary(
    SUMMARY_FIELDS.map((field) => (data as Record<string, unknown>)[field]),
    id
  );
};

/**
 * A task as the already loaded answers know it (list rows, tiles, a task's parts), shaped like
 * its own page's answer with everything a list doesn't carry left empty. The first answer that
 * holds the task wins, so pass the freshest first.
 */
export const knownGoalDetail = (answers: unknown[], id: string): GoalNodeDetail | undefined => {
  const node = findSummary(answers, id);
  return node
    ? { node, ancestors: [], children: [], events: [], relations: [], estimate: null }
    : undefined;
};
