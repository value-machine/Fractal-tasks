import { DONE_BY, undecidedNote } from "./stepDoer.ts";
import { MY_STEPS_LIMIT, type MyStep, type NodeSummary, type Store } from "./store.ts";

/** One open step as an agent gets it: enough to pick or question it; focus_node has the rest. */
export interface MyStepLine {
  id: string;
  title: string;
  goal: string;
  status: MyStep["status"];
  /** "to_split": an agent said it still has to be split. "undecided": nobody said, see child_count for what it needs. */
  done_by: "person" | "agent" | "to_split" | "undecided";
  /** 0: still to split or mark as a step. Above 0 with done_child_count equal: check and close it. */
  child_count: number;
  done_child_count: number;
  claimed_by: string | null;
  claimed_by_me: boolean;
  blocked: boolean;
  waits_for: { id: string; title: string }[];
  visibility: MyStep["visibility"];
  idle_days: number;
}

const doneBy = (step: MyStep): MyStepLine["done_by"] => {
  if (step.leaf_type) return DONE_BY[step.leaf_type];
  return step.needs_split && step.child_count === 0 ? "to_split" : "undecided";
};

const toLine = (step: MyStep): MyStepLine => ({
  id: step.id,
  title: step.title,
  goal: step.goal_title,
  status: step.status,
  done_by: doneBy(step),
  child_count: step.child_count,
  done_child_count: step.done_child_count,
  claimed_by: step.claimed_by,
  claimed_by_me: step.claimed_by_me,
  blocked: step.blocked,
  waits_for: step.waits_for,
  visibility: step.visibility,
  idle_days: step.idle_days,
});

/** Blocked steps are left out: who does them may depend on the decision they wait for. */
const needsAnswer = (line: MyStepLine): boolean =>
  line.done_by === "undecided" && line.child_count === 0 && !line.blocked;

/**
 * The signed-in person's whole list for the `my_tasks` tool: the same open steps the site's
 * "My tasks" page shows, next to their private goals and claims.
 */
export async function myTaskList(store: Pick<Store, "myTasks" | "mySteps">): Promise<{
  private_goals: NodeSummary[];
  claimed: NodeSummary[];
  steps: MyStepLine[];
  steps_note?: string;
  undecided_note?: string;
}> {
  const lists = await store.myTasks();
  const steps = (await store.mySteps()).map(toLine);
  // Say so when the list is cut off, or an agent would take it for everything there is.
  const cutOff = steps.length >= MY_STEPS_LIMIT;
  const undecided = steps.filter(needsAnswer).length;
  return {
    ...lists,
    steps,
    ...(cutOff ? { steps_note: `Only the ${MY_STEPS_LIMIT} oldest; there may be more.` } : {}),
    ...(undecided ? { undecided_note: undecidedNote(undecided, cutOff) } : {}),
  };
}
