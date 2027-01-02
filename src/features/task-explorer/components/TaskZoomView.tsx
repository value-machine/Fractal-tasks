import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Crosshair, Maximize2, Minus, Plus } from "lucide-react";
import { Alert } from "@/components/common/Alert";
import { Button } from "@/components/common/Button";
import { useZoomStage, type ZoomStageControls } from "@/features/task-explorer/hooks/useZoomStage";
import {
  ZOOM_SCROLL_ATTR,
  type ExplorerTask,
} from "@/features/task-explorer/types/taskExplorer.types";
import { cn } from "@/shared/utils/cn";
import { describePrivateSteps } from "@/shared/utils/describePrivateSteps";

export interface TaskZoomViewProps {
  focusId: string;
  /** Where the arrow at the top leads, and what that place is called. */
  back: { to: string; label: string };
  /** The task's own card body; the zoom view only frames, places and scales it. */
  renderCard: (id: string) => ReactNode;
  /** Tasks that are the signed-in person's: ringed wherever they show. */
  mineIds: string[];
  /** A task was tapped (replace false) or the camera settled on one (replace true). */
  onFocus: (id: string, replace: boolean) => void;
}

const dotClass = (t: ExplorerTask): string => {
  if (t.status === "done") return "bg-success";
  if (t.status === "overtaken") return "bg-border";
  if (t.claimed_by || t.status === "in_progress") return "bg-warning";
  if (t.blocks_open > 0) return "bg-destructive";
  return t.status === "reviewed" ? "bg-info" : "bg-muted-foreground";
};

/** A task too small for its card but large enough to read: status, title, and whether it's yours. */
const TitleCard = ({ task, mine }: { task: ExplorerTask; mine: boolean }) => {
  const privateSteps = describePrivateSteps(task.unseen_open_child_count);
  return (
    <div
      className={cn(
        "flex size-full flex-col gap-[4cqw] overflow-hidden rounded-[6cqw] border bg-card p-[7cqw] text-card-foreground elevation-sm",
        mine && "ring-2 ring-primary"
      )}
    >
      <div className="flex h-[9cqw] shrink-0 items-center gap-[3cqw] text-[6cqw] text-muted-foreground">
        <span className={cn("size-[5cqw] shrink-0 rounded-full", dotClass(task))} />
        {mine && <span className="font-semibold text-primary">Yours</span>}
        {privateSteps && <span className="truncate">{privateSteps}</span>}
      </div>
      <p
        className={cn(
          "m-0 line-clamp-(--zoom-title-lines) font-heading text-[8.5cqw] leading-tight font-semibold",
          task.status === "overtaken" && "text-muted-foreground line-through"
        )}
      >
        {task.title}
      </p>
    </div>
  );
};

const cardShell =
  "absolute top-0 left-0 origin-top-left opacity-0 will-change-transform [contain:layout_paint]";

const ZoomButtons = ({ controls }: { controls: ZoomStageControls }) => (
  <div
    data-zoom-controls=""
    role="toolbar"
    aria-label="Zoom"
    className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1 rounded-card border bg-card p-1 elevation-md sm:top-1/2 sm:right-4 sm:bottom-auto sm:left-auto sm:-translate-x-0 sm:-translate-y-1/2 sm:flex-col"
  >
    <Button variant="ghost" size="icon" aria-label="Zoom in" onClick={controls.zoomIn}>
      <Plus />
    </Button>
    <Button variant="ghost" size="icon" aria-label="Zoom out" onClick={controls.zoomOut}>
      <Minus />
    </Button>
    <Button
      variant="ghost"
      size="icon"
      aria-label="Back to this task"
      onClick={controls.backToFocus}
    >
      <Crosshair />
    </Button>
    <Button variant="ghost" size="icon" aria-label="Whole tree" onClick={controls.showWhole}>
      <Maximize2 />
    </Button>
  </div>
);

const ZoomTopBar = ({ title, back }: { title: string; back: TaskZoomViewProps["back"] }) => (
  <div
    data-zoom-controls=""
    className="dark absolute inset-x-0 top-0 flex h-12 items-center gap-2 px-3 text-foreground"
  >
    <Link
      to={back.to}
      aria-label={`Back to ${back.label}`}
      title={`Back to ${back.label}`}
      className="grid size-9 place-items-center rounded-button text-muted-foreground hover:bg-accent hover:text-foreground"
    >
      <ArrowLeft />
    </Link>
    <span className="truncate font-heading text-sm font-semibold">{title}</span>
  </div>
);

/**
 * One task fills the screen as a card; zooming out shows where it sits, as threads and smaller
 * cards around it, like a whiteboard. Far tasks are drawn cheaply on a canvas (dots and plates)
 * and only the few close enough to read get DOM cards.
 */
export const TaskZoomView = ({
  focusId,
  back,
  renderCard,
  mineIds,
  onFocus,
}: TaskZoomViewProps) => {
  const z = useZoomStage({ focusId, mineIds, onFocus });

  return (
    <div
      ref={z.refs.stage}
      className="fixed inset-x-0 top-toolbar bottom-0 z-10 cursor-grab touch-none overflow-hidden select-none"
    >
      <div ref={z.refs.ground} className="dark absolute inset-0 bg-background">
        <canvas ref={z.refs.canvas} className="absolute inset-0 size-full" />
      </div>
      <div ref={z.refs.cards} className="absolute inset-0">
        {z.cards.title.map((id) => {
          const task = z.tasks.get(id);
          return task ? (
            <div
              key={id}
              ref={z.register(id)}
              className={cn(cardShell, "pointer-events-none @container")}
            >
              <TitleCard task={task} mine={z.mine.has(id)} />
            </div>
          ) : null;
        })}
        {z.cards.full.map((id) => (
          <div
            key={id}
            ref={z.register(id)}
            className={cn(
              cardShell,
              "pointer-events-none cursor-auto overflow-hidden rounded-card border bg-card text-card-foreground elevation-md data-[active=true]:pointer-events-auto",
              z.mine.has(id) && "ring-2 ring-primary"
            )}
          >
            <div
              {...{ [ZOOM_SCROLL_ATTR]: "" }}
              className="h-full touch-pan-y overflow-y-auto overscroll-contain p-5 select-text sm:p-8"
            >
              {renderCard(id)}
            </div>
          </div>
        ))}
      </div>
      {z.hover && (
        <div
          className="pointer-events-none absolute z-20 max-w-64 rounded-md bg-popover px-2.5 py-1.5 text-sm text-popover-foreground elevation-md"
          style={{ left: z.hover.x + 14, top: z.hover.y + 10 }}
        >
          {z.hover.task.title}
        </div>
      )}
      <ZoomTopBar title={z.root?.title ?? ""} back={back} />
      <ZoomButtons controls={z.controls} />
      {z.failed && (
        <Alert variant="destructive" className="absolute inset-x-4 bottom-20 mx-auto max-w-md">
          Could not load the tasks around this one.
        </Alert>
      )}
    </div>
  );
};
