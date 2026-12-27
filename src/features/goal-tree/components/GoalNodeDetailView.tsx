import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import type { GoalNodeDetail } from "@/features/goal-tree/types/goalTree.types";
import { GoalNodeFacts, GoalNodeFrame } from "@/features/goal-tree/components/GoalNodeFrame";
import {
  GoalEventLog,
  GoalLinkList,
  GoalRelationList,
} from "@/features/goal-tree/components/GoalSidePanels";

const linkClassName = "text-sm text-primary no-underline hover:underline";

/**
 * One task as a card: what it is and what to do. Where it sits and what it splits into show as
 * the threads around the card; everything else is disclosed under "More about this task".
 */
export const GoalNodeDetailView = ({
  detail,
  action,
  loading = false,
}: {
  detail: GoalNodeDetail;
  /** What the person can do with the task from here, under its main text. */
  action?: ReactNode;
  /** Only what a list already knew is in; the rest is on its way. */
  loading?: boolean;
}) => {
  const id = encodeURIComponent(detail.node.id);
  return (
    <>
      <GoalNodeFrame node={detail.node} />
      {action && <div className="mt-5">{action}</div>}
      <details className="group mt-6 border-t pt-4">
        <summary className="cursor-pointer text-sm font-semibold text-muted-foreground select-none hover:text-foreground">
          More about this task
        </summary>
        <div className="mt-4 grid gap-5">
          <GoalNodeFacts node={detail.node} estimate={detail.estimate} />
          <GoalLinkList links={detail.node.links} />
          {loading ? (
            <p role="status" className="text-sm text-muted-foreground">
              Loading the rest…
            </p>
          ) : (
            <>
              <GoalRelationList
                relations={detail.relations}
                servedPrivately={detail.served_privately}
              />
              <GoalEventLog events={detail.events} />
            </>
          )}
          <div className="flex flex-wrap gap-x-5 gap-y-1">
            {detail.node.child_count > 0 && (
              <>
                <Link to={`/nodes/${id}/explore`} className={linkClassName}>
                  Dive through its parts
                </Link>
                <Link to={`/nodes/${id}/graph`} className={linkClassName}>
                  Show as graph
                </Link>
              </>
            )}
            <Link to={`/nodes/${id}/agent-view`} className={linkClassName}>
              What an agent sees on this task
            </Link>
          </div>
        </div>
      </details>
    </>
  );
};
