import { useCallback, useMemo } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { OpenInAgent } from "@/features/agent-context/components/OpenInAgent";
import { taskHandoffPrompt } from "@/features/agent-context/services/agentHandoffPrompt";
import { GoalNodeDetailView } from "@/features/goal-tree/components/GoalNodeDetailView";
import { GoalQueryState } from "@/features/goal-tree/components/GoalQueryState";
import { useGoalNode, useMyTasks } from "@/features/goal-tree/hooks/useGoalTreeQueries";
import { useLastList } from "@/features/goal-tree/hooks/useLastList";
import { isGoalClosed } from "@/features/goal-tree/types/goalTreeLabels";
import { TaskZoomView } from "@/features/task-explorer/components/TaskZoomView";
import { useAuthContext } from "@/shared/context/AuthContext";

/** One task's card, loaded on its own so each card on the stage stays independent. */
const TaskCard = ({ id }: { id: string }) => {
  const { user } = useAuthContext();
  const node = useGoalNode(id, user?.id ?? null);
  return (
    <GoalQueryState query={node}>
      {(detail) => (
        <GoalNodeDetailView
          detail={detail}
          loading={node.isPlaceholderData}
          action={
            !isGoalClosed(detail.node.status) && (
              <OpenInAgent prompt={taskHandoffPrompt(detail.node)} />
            )
          }
        />
      )}
    </GoalQueryState>
  );
};

const renderCard = (id: string) => <TaskCard id={id} />;

/** A task as a card that fills the screen; zoom out to see where it sits (/nodes/:id). */
export const GoalNodePage = () => {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const { user } = useAuthContext();
  const back = useLastList();
  const myTasks = useMyTasks(user?.id ?? null);
  const mineIds = useMemo(
    () =>
      myTasks.data ? [...myTasks.data.claimed, ...myTasks.data.private_goals].map((t) => t.id) : [],
    [myTasks.data]
  );
  const onFocus = useCallback(
    (next: string, replace: boolean) => navigate(`/nodes/${encodeURIComponent(next)}`, { replace }),
    [navigate]
  );

  return (
    <TaskZoomView
      focusId={id}
      back={back}
      renderCard={renderCard}
      mineIds={mineIds}
      onFocus={onFocus}
    />
  );
};
