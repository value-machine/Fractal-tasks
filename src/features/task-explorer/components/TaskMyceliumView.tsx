import { Alert } from "@/components/common/Alert";
import { Spinner } from "@/components/common/Spinner";
import { useMyceliumCanvas } from "@/features/task-explorer/hooks/useMyceliumCanvas";
import { useMyceliumNetwork } from "@/features/task-explorer/hooks/useMyceliumNetwork";

const LEGEND: [string, string][] = [
  ["bg-muted-foreground", "open"],
  ["bg-warning", "someone is on it"],
  ["bg-success", "done"],
  ["bg-destructive", "others wait on it"],
];

/**
 * The mycelium: the tree as threads on a dark ground, each level the same picture, smaller.
 * Tapping a task opens its window and glides there; the rest of what was opened stays.
 * Loaded lazily with Sigma (WebGL), so other pages do not carry it.
 */
export const TaskMyceliumView = ({
  focusId,
  onOpen,
}: {
  focusId: string;
  onOpen: (id: string) => void;
}) => {
  const { network, placed, isLoading, error } = useMyceliumNetwork(focusId);
  const { containerRef, hovered } = useMyceliumCanvas({ network, placed, focusId, onOpen });
  const hoveredTask = hovered
    ? (network.tasks.get(hovered) ?? network.stubs.get(hovered))
    : undefined;
  const count = placed.size;

  return (
    <div className="flex flex-col gap-2">
      {error && (
        <Alert variant="destructive">
          <b>Could not load this part.</b> {error instanceof Error ? error.message : ""}
        </Alert>
      )}
      <div className="dark relative h-[70vh] min-h-96 overflow-hidden rounded-card bg-background text-foreground">
        <div ref={containerRef} className="absolute inset-0" />
        {isLoading && (
          <div className="absolute inset-0 grid place-items-center">
            <Spinner />
          </div>
        )}
        <p className="pointer-events-none absolute top-3 right-3 left-3 text-sm" aria-live="polite">
          {hoveredTask
            ? hoveredTask.title
            : `${count} tasks open · scroll or pinch to zoom, tap to go in`}
        </p>
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        {LEGEND.map(([dot, label]) => (
          <span key={label} className="flex items-center gap-1.5">
            <span className={`size-2.5 rounded-full ${dot}`} aria-hidden="true" />
            {label}
          </span>
        ))}
        <span>faded: nothing happened for a while · coloured threads: relations</span>
      </div>
    </div>
  );
};
