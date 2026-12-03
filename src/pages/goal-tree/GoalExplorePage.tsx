import { lazy, Suspense } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { PageLoadingState } from "@/components/common/PageLoadingState";
import { SegmentedControl } from "@/components/common/SegmentedControl";
import { GoalQueryState } from "@/features/goal-tree/components/GoalQueryState";
import { GoalTreeShell } from "@/features/goal-tree/components/GoalTreeNav";
import { TaskDiveView } from "@/features/task-explorer/components/TaskDiveView";
import { useTaskNeighbourhood } from "@/features/task-explorer/hooks/useTaskNeighbourhood";
import {
  TASK_EXPLORER_VIEWS,
  type TaskExplorerView,
} from "@/features/task-explorer/types/taskExplorer.types";

// Sigma (WebGL) loads only when someone opens the mycelium.
const TaskMyceliumView = lazy(() =>
  import("@/features/task-explorer/components/TaskMyceliumView").then((m) => ({
    default: m.TaskMyceliumView,
  }))
);

const VIEW_OPTIONS = [
  { value: "dive" as const, label: "Dive" },
  { value: "mycelium" as const, label: "Mycelium" },
];

const explorePath = (id: string, view: TaskExplorerView) =>
  `/nodes/${encodeURIComponent(id)}/explore?view=${view}`;

/** Explore a tree from any task, as the dive or the mycelium (/nodes/:id/explore?view=). */
export const GoalExplorePage = () => {
  const { id = "" } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const asked = params.get("view") as TaskExplorerView | null;
  const view: TaskExplorerView = asked && TASK_EXPLORER_VIEWS.includes(asked) ? asked : "dive";
  const neighbourhood = useTaskNeighbourhood(id);
  const focus = neighbourhood.data?.nodes.find((n) => n.id === id);

  return (
    <GoalTreeShell>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="max-w-[60ch] font-heading text-2xl font-semibold">
          {focus ? focus.title : "Explore"}
        </h1>
        <div className="flex items-center gap-3">
          <SegmentedControl
            className="w-56"
            options={VIEW_OPTIONS}
            value={view}
            onValueChange={(next) => navigate(explorePath(id, next), { replace: true })}
          />
          <Link
            to={`/nodes/${encodeURIComponent(id)}`}
            className="text-sm whitespace-nowrap text-primary no-underline hover:underline"
          >
            Task page
          </Link>
        </div>
      </div>
      {view === "dive" ? (
        <GoalQueryState query={neighbourhood}>
          {(data) => <TaskDiveView neighbourhood={data} />}
        </GoalQueryState>
      ) : (
        <Suspense fallback={<PageLoadingState />}>
          <TaskMyceliumView
            focusId={id}
            onOpen={(next) => navigate(explorePath(next, "mycelium"))}
          />
        </Suspense>
      )}
    </GoalTreeShell>
  );
};
