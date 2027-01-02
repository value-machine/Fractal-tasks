import { Link } from "react-router-dom";
import { useAuthContext } from "@/shared/context/AuthContext";
import { PageLoadingState } from "@/components/common/PageLoadingState";
import { NewTaskLine } from "@/features/agent-context/components/NewTaskLine";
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
  describeMyStep,
  splitMySteps,
  type FoldedSteps,
  type MyStepGroup,
} from "@/features/goal-tree/services/myStepGroups";
import type { GoalMyStep } from "@/features/goal-tree/types/goalTree.types";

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
          <div className="flex items-center gap-2 justify-self-end">
            {step.visibility !== group.visibility && (
              <GoalPrivatePill visibility={step.visibility} />
            )}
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

/**
 * A step the person does: only its title, everything else is on its own page.
 * Second copy of the link card in `GoalRow`; extract it at the third.
 */
const StepLine = ({ step }: { step: GoalMyStep }) => (
  <Link
    to={`/nodes/${encodeURIComponent(step.id)}`}
    title={step.title}
    className="block rounded-card border bg-card px-4 py-3.5 no-underline transition-colors hover:border-primary"
  >
    <span className="line-clamp-2 leading-snug font-semibold">{step.title}</span>
  </Link>
);

/**
 * Steps that do not need the person now: one line with a count until it is opened.
 * Second copy of the quiet disclosure in `GoalNodeDetailView`; extract it at the third.
 */
const StepFold = ({ label, steps }: { label: string; steps: FoldedSteps }) => {
  if (steps.count === 0) return null;
  return (
    <details className="border-t">
      <summary className="cursor-pointer py-3.5 text-sm font-semibold text-muted-foreground select-none hover:text-foreground">
        {steps.count} {label}
      </summary>
      <div className="pt-2">
        {steps.groups.map((group) => (
          <GoalSection key={group.id} group={group} />
        ))}
      </div>
    </details>
  );
};

const MyStepList = ({ steps }: { steps: GoalMyStep[] }) => {
  const { person, agent, waiting } = splitMySteps(steps);
  return (
    <>
      {person.length > 0 ? (
        <ul className="m-0 mb-6 grid list-none gap-2.5 p-0">
          {person.map((step) => (
            <li key={step.id}>
              <StepLine step={step} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="mb-6 rounded-card border-2 border-dashed p-5 text-muted-foreground">
          {steps.length === 0
            ? "Nothing here yet. Add a task above, or claim a step."
            : "Nothing for you to do right now."}
        </p>
      )}
      <StepFold label="for your agent" steps={agent} />
      <StepFold label="waiting" steps={waiting} />
    </>
  );
};

/** The signed-in person's own list (/me): what they can do now, the rest folded under it. */
export const MyTasksPage = () => {
  const { user, loading } = useAuthContext();
  const tasks = useMyTasks(user?.id ?? null);
  if (loading) return <PageLoadingState />;

  return (
    <GoalTreeShell>
      <section className="mb-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h1 className="font-heading text-3xl font-semibold">My tasks</h1>
        {user && Boolean(tasks.data?.steps.length) && (
          <OpenInAgent prompt={myTasksHandoffPrompt()} />
        )}
      </section>
      {user ? (
        <>
          <NewTaskLine />
          <GoalQueryState query={tasks}>
            {(data) => <MyStepList steps={data.steps} />}
          </GoalQueryState>
        </>
      ) : (
        <SignInPanel returnPath="/me" />
      )}
    </GoalTreeShell>
  );
};
