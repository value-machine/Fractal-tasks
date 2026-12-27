import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuthContext } from "@/shared/context/AuthContext";
import { PageLoadingState } from "@/components/common/PageLoadingState";
import { SegmentedControl } from "@/components/common/SegmentedControl";
import { OpenInAgent, OpenInAgentButton } from "@/features/agent-context/components/OpenInAgent";
import {
  myTasksHandoffPrompt,
  taskHandoffPrompt,
} from "@/features/agent-context/services/agentHandoffPrompt";
import { SignInPanel } from "@/features/auth/components/SignInPanel";
import { GoalPrivatePill } from "@/features/goal-tree/components/GoalPills";
import { GoalQueryState } from "@/features/goal-tree/components/GoalQueryState";
import { GoalRow } from "@/features/goal-tree/components/GoalRow";
import { GoalTreeShell } from "@/features/goal-tree/components/GoalTreeNav";
import { useMyTasks } from "@/features/goal-tree/hooks/useGoalTreeQueries";
import {
  countMySteps,
  describeMyStep,
  groupMySteps,
  type MyStepGroup,
} from "@/features/goal-tree/services/myStepGroups";
import type { GoalMyStep, GoalMyStepFilter } from "@/features/goal-tree/types/goalTree.types";

const FILTERS: { value: GoalMyStepFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "person", label: "Person" },
  { value: "agent", label: "Agent" },
  { value: "stuck", label: "Stuck" },
];

const GoalSection = ({ group }: { group: MyStepGroup }) => (
  <section className="mb-7">
    <h2 className="mb-2.5 flex items-start justify-between gap-3 font-heading text-lg leading-snug font-semibold">
      <Link
        to={`/nodes/${encodeURIComponent(group.id)}`}
        title={group.title}
        className="line-clamp-2 no-underline hover:underline"
      >
        {group.title}
      </Link>
      <GoalPrivatePill visibility={group.visibility} />
    </h2>
    <div className="grid gap-2.5">
      {group.steps.map((step) => (
        <div key={step.id} className="grid gap-1.5 sm:grid-cols-[1fr_auto] sm:items-center">
          <GoalRow item={{ ...step, why: describeMyStep(step) }} />
          <div className="justify-self-end">
            <OpenInAgentButton
              prompt={taskHandoffPrompt(step)}
              about={step.title}
              variant="ghost"
            />
          </div>
        </div>
      ))}
    </div>
  </section>
);

const MyStepList = ({ steps }: { steps: GoalMyStep[] }) => {
  const [filter, setFilter] = useState<GoalMyStepFilter>("all");
  const counts = countMySteps(steps);
  const groups = groupMySteps(steps, filter);
  return (
    <>
      {steps.length > 0 && (
        <div className="mb-5 grid gap-1.5">
          <p className="text-sm text-muted-foreground">Let your agent clean up what is outdated:</p>
          <OpenInAgent prompt={myTasksHandoffPrompt()} />
        </div>
      )}
      <div className="mb-5">
        <SegmentedControl<GoalMyStepFilter>
          options={FILTERS.map((f) => ({ ...f, label: `${f.label} ${counts[f.value]}` }))}
          value={filter}
          onValueChange={setFilter}
        />
      </div>
      {groups.map((group) => (
        <GoalSection key={group.id} group={group} />
      ))}
      {groups.length === 0 && (
        <p className="rounded-card border-2 border-dashed p-5 text-muted-foreground">
          {steps.length === 0
            ? "Nothing here yet. Ask your agent to create a goal, or claim a step."
            : "Nothing under this filter."}
        </p>
      )}
    </>
  );
};

/** The signed-in person's own list (/me): the open steps of their goals, and what they claimed. */
export const MyTasksPage = () => {
  const { user, loading } = useAuthContext();
  const tasks = useMyTasks(user?.id ?? null);
  if (loading) return <PageLoadingState />;

  return (
    <GoalTreeShell>
      <section className="mb-5">
        <h1 className="mb-1.5 font-heading text-3xl font-semibold">My tasks</h1>
        <p className="max-w-[70ch] text-muted-foreground">
          The open steps of your goals and everything you claimed.
        </p>
      </section>
      {user ? (
        <GoalQueryState query={tasks}>{(data) => <MyStepList steps={data.steps} />}</GoalQueryState>
      ) : (
        <SignInPanel returnPath="/me" />
      )}
    </GoalTreeShell>
  );
};
