import { Link } from "react-router-dom";
import { cn } from "@/shared/utils/cn";
import { describePrivateSteps } from "@/shared/utils/describePrivateSteps";
import type {
  TaskExplorerNode,
  TaskExplorerStatus,
  TaskNeighbourhood,
} from "@/features/task-explorer/types/taskExplorer.types";

// Second copy of the status dot colours: goal-tree/components/GoalPills.tsx has the first.
// A third user moves them to a shared status-colour module (code-style F2).
const STATUS_DOT: Record<TaskExplorerStatus, string> = {
  proposed: "bg-muted-foreground",
  reviewed: "bg-info",
  in_progress: "bg-warning",
  done: "bg-success",
  overtaken: "bg-muted-foreground/40",
};

/** Same element on both pages, so the browser morphs a tile into the next page's header. */
const morphName = (id: string) => ({ viewTransitionName: `task-${id}` });

const explorePath = (id: string) => `/nodes/${encodeURIComponent(id)}/explore`;

/** Stillness fades a task, a week idle to half (the same curve as the mycelium). */
const stillOpacity = (t: TaskExplorerNode) =>
  t.status === "done" || t.status === "overtaken" ? 1 : Math.max(0.4, 1 / (1 + t.idle_days / 7));

const KIND = { human: "for a person", agent: "for an agent" } as const;

function describe(t: TaskExplorerNode): string {
  const parts = [
    t.child_count ? `${t.child_count} parts` : t.leaf_type ? KIND[t.leaf_type] : "not split yet",
    describePrivateSteps(t.unseen_open_child_count),
    t.claimed_by ? `${t.claimed_by} is on it` : "",
    t.idle_days >= 3 && t.status !== "done" ? `still for ${t.idle_days} days` : "",
    t.blocks_open ? `${t.blocks_open} waiting on it` : "",
  ];
  return parts.filter(Boolean).join(" · ");
}

const Dots = ({ tasks, more }: { tasks: TaskExplorerNode[]; more: number }) => (
  <span className="flex flex-wrap items-center gap-1" aria-hidden="true">
    {tasks.map((t) => (
      <span key={t.id} className={cn("size-2.5 rounded-full", STATUS_DOT[t.status])} />
    ))}
    {more > 0 && <span className="text-xs text-muted-foreground">+{more}</span>}
  </span>
);

const Tile = ({ task, below }: { task: TaskExplorerNode; below: TaskExplorerNode[] }) => (
  <Link
    to={task.child_count ? explorePath(task.id) : `/nodes/${encodeURIComponent(task.id)}`}
    viewTransition
    style={{ ...morphName(task.id), opacity: stillOpacity(task) }}
    className={cn(
      "flex min-h-24 flex-col gap-2 rounded-card border bg-card p-3 text-foreground no-underline transition-colors hover:border-primary",
      task.blocks_open ? "border-destructive ring-1 ring-destructive" : "border-border"
    )}
  >
    <span className="flex items-start gap-2">
      <span className={cn("mt-1.5 size-2.5 shrink-0 rounded-full", STATUS_DOT[task.status])} />
      <b className="leading-snug font-semibold">{task.title}</b>
    </span>
    <span className="text-xs text-muted-foreground">{describe(task)}</span>
    {task.child_count > 0 && <Dots tasks={below} more={task.hidden_children} />}
  </Link>
);

/**
 * The dive: the focus as a header and its parts as tiles. Opening a tile morphs it into the
 * next page's header (a view transition), so going down the tree feels like going inside.
 */
export const TaskDiveView = ({ neighbourhood }: { neighbourhood: TaskNeighbourhood }) => {
  const focus = neighbourhood.nodes.find((n) => n.id === neighbourhood.focus_id);
  if (!focus) return null;
  const children = neighbourhood.nodes.filter((n) => n.depth === 1);
  return (
    <div className="flex flex-col gap-4">
      {neighbourhood.path.length > 0 && (
        <nav aria-label="Path" className="flex flex-wrap gap-1.5 text-sm">
          {neighbourhood.path.map((p) => (
            <Link
              key={p.id}
              to={explorePath(p.id)}
              viewTransition
              style={morphName(p.id)}
              className="rounded-full border border-border px-2.5 py-1 text-muted-foreground no-underline hover:text-foreground"
            >
              {p.title.length > 36 ? `${p.title.slice(0, 35)}…` : p.title}
            </Link>
          ))}
        </nav>
      )}
      <header
        style={morphName(focus.id)}
        className="rounded-card border-l-4 border-primary bg-card p-4"
      >
        <h2 className="font-heading text-xl font-semibold">{focus.title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {describe(focus)} ·{" "}
          <Link to={`/nodes/${encodeURIComponent(focus.id)}`} className="text-primary">
            Open the task page
          </Link>
        </p>
      </header>
      {children.length > 0 ? (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(13rem,1fr))] gap-3">
          {children.map((c) => (
            <Tile
              key={c.id}
              task={c}
              below={neighbourhood.nodes.filter((n) => n.parent_id === c.id)}
            />
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          This is one step. Claim it and report back from the task page.
        </p>
      )}
      {focus.hidden_children > 0 && (
        <p className="text-sm text-muted-foreground">
          And {focus.hidden_children} more parts: the task page lists them all.
        </p>
      )}
    </div>
  );
};
