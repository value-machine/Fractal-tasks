import { GOAL_ROLE_COPY } from "@/features/goal-tree/types/goalTreeLabels";

/** A list of tasks to go back to: where it is and what it is called. */
export interface TaskListPlace {
  to: string;
  label: string;
}

export const ALL_GOALS: TaskListPlace = { to: "/", label: "all goals" };

const LIST_LABELS: Record<string, string> = {
  "/": ALL_GOALS.label,
  "/me": "My tasks",
  "/views/donor": GOAL_ROLE_COPY.donor.title,
  "/views/executor": GOAL_ROLE_COPY.executor.title,
  "/search": "search results",
};

/** Per page load, on purpose: a task opened directly has no list behind it. */
let last = ALL_GOALS;

/** Note the list a person is on; other pages in the same frame leave the last list standing. */
export const rememberList = (pathname: string, search: string): void => {
  const label = LIST_LABELS[pathname];
  if (label) last = { to: `${pathname}${search}`, label };
};

/** The list the person last looked at, or all goals when they opened a task directly. */
export const lastList = (): TaskListPlace => last;
