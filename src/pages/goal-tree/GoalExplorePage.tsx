import { Link, useParams } from "react-router-dom";
import { GoalQueryState } from "@/features/goal-tree/components/GoalQueryState";
import { GoalTreeShell } from "@/features/goal-tree/components/GoalTreeNav";
import { TaskDiveView } from "@/features/task-explorer/components/TaskDiveView";
import { useTaskNeighbourhood } from "@/features/task-explorer/hooks/useTaskNeighbourhood";

/** Dive through a tree from any task (/nodes/:id/explore). */
export const GoalExplorePage = () => {
  const { id = "" } = useParams();
  const neighbourhood = useTaskNeighbourhood(id);
  const focus = neighbourhood.data?.nodes.find((n) => n.id === id);

  return (
    <GoalTreeShell>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="max-w-[60ch] font-heading text-2xl font-semibold">
          {focus ? focus.title : "Explore"}
        </h1>
        <Link
          to={`/nodes/${encodeURIComponent(id)}`}
          className="text-sm whitespace-nowrap text-primary no-underline hover:underline"
        >
          Task page
        </Link>
      </div>
      <GoalQueryState query={neighbourhood}>
        {(data) => <TaskDiveView neighbourhood={data} />}
      </GoalQueryState>
    </GoalTreeShell>
  );
};
