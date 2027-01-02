import { Alert } from "@/components/common/Alert";
import { cn } from "@/shared/utils/cn";
import { formatRelativeTime } from "@/shared/utils/formatRelativeTime";
import type { GoalEstimate, GoalNodeSummary } from "@/features/goal-tree/types/goalTree.types";
import {
  describeGoalDuration,
  describeGoalMinutes,
  describeGoalRequirement,
  GOAL_STATUS_LABELS,
  GOAL_VERIFICATION_LABELS,
  isGoalClosed,
} from "@/features/goal-tree/types/goalTreeLabels";
import {
  GoalPrivatePill,
  GoalPrivateSteps,
  GoalStatusPill,
} from "@/features/goal-tree/components/GoalPills";

const Fact = ({ term, children }: { term: string; children: string }) => (
  <div className="text-sm">
    <dt className="mb-0.5 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
      {term}
    </dt>
    <dd className="m-0">{children}</dd>
  </div>
);

/** "About 5 hours over 4 open steps (1 without an estimate)"; null when nothing is open below. */
const describeEstimate = (estimate: GoalEstimate | null | undefined): string | null => {
  if (!estimate?.open_leaves) return null;
  const known = estimate.open_leaves - estimate.unestimated_leaves;
  if (known === 0) return `${estimate.open_leaves} open steps, none estimated yet`;
  const missing = estimate.unestimated_leaves
    ? ` (${estimate.unestimated_leaves} without an estimate)`
    : "";
  return `About ${describeGoalMinutes(estimate.open_leaf_minutes)} over ${estimate.open_leaves} open steps${missing}`;
};

/** The details behind "More about this task": everything except what the task is and what to do. */
const factsOf = (node: GoalNodeSummary, estimate?: GoalEstimate | null): [string, string][] => {
  const facts: [string, string | null][] = [
    ["Who", node.leaf_who],
    ["How", node.leaf_how],
    ["Then", node.leaf_follow_up],
    ["How we know it worked", node.done_check],
    ["Status", GOAL_STATUS_LABELS[node.status]],
    ["Done by", node.leaf_type && (node.leaf_type === "human" ? "A person" : "An agent")],
    ["Time", describeGoalDuration(node.duration_minutes)],
    ["Time left below", describeEstimate(estimate)],
    [
      "Needs",
      node.requirements.length ? node.requirements.map(describeGoalRequirement).join(", ") : null,
    ],
    [
      "Verification",
      node.verification_level ? (GOAL_VERIFICATION_LABELS[node.verification_level] ?? null) : null,
    ],
    [
      "Claimed",
      node.claimed_by && node.claimed_at
        ? `${node.claimed_by}, ${formatRelativeTime(node.claimed_at)}`
        : null,
    ],
    ["Labels", node.labels.join(", ")],
  ];
  return facts.filter((fact): fact is [string, string] => Boolean(fact[1]));
};

const GoalSplitReasoning = ({ node }: { node: GoalNodeSummary }) => {
  if (!node.split_hypothesis) return null;
  return (
    <div className="mt-4 rounded-card bg-muted p-4 text-sm">
      <p className="my-1">
        <b>Why these subtasks complete it:</b> {node.split_hypothesis}
      </p>
      {node.split_prediction && (
        <p className="my-1">
          <b>Prediction:</b> {node.split_prediction}
        </p>
      )}
      {node.split_assumptions && (
        <p className="my-1">
          <b>Rests on:</b> {node.split_assumptions}
          {node.split_at && (
            <small className="text-muted-foreground">
              {" "}
              (split {formatRelativeTime(node.split_at)})
            </small>
          )}
        </p>
      )}
    </div>
  );
};

/** Facts, time and split reasoning: disclosed on request, under the card's main text. */
export const GoalNodeFacts = ({
  node,
  estimate,
}: {
  node: GoalNodeSummary;
  estimate?: GoalEstimate | null;
}) => {
  const facts = factsOf(node, estimate);
  return (
    <>
      {facts.length > 0 && (
        <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
          {facts.map(([term, value]) => (
            <Fact key={term} term={term}>
              {value}
            </Fact>
          ))}
        </dl>
      )}
      <GoalSplitReasoning node={node} />
    </>
  );
};

/**
 * The focused task as a card: the title and the one thing to do now. Its parts show as the
 * threads around it, so the card does not list them; the rest waits behind "More".
 */
export const GoalNodeFrame = ({ node }: { node: GoalNodeSummary }) => (
  <article>
    <h1
      className={cn(
        "max-w-[30ch] font-heading text-3xl leading-tight font-semibold",
        node.status === "overtaken" && "text-muted-foreground line-through"
      )}
    >
      {node.title}
    </h1>
    <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted-foreground empty:hidden">
      {isGoalClosed(node.status) && <GoalStatusPill status={node.status} />}
      <GoalPrivatePill visibility={node.visibility} />
      <GoalPrivateSteps open={node.unseen_open_child_count} />
    </div>
    {node.next_action && <p className="mt-4 max-w-[60ch] text-lg">{node.next_action}</p>}
    {node.leaf_type === "human" && node.leaf_what && (
      <blockquote className="mt-4 max-w-[60ch] border-l-4 border-warning pl-3 whitespace-pre-wrap">
        {node.leaf_what}
      </blockquote>
    )}
    {node.unclear_reason && (
      <Alert variant="warning" className="mt-3">
        Bounced back as unclear: {node.unclear_reason}
      </Alert>
    )}
    {node.overtaken_note && (
      <Alert variant="info" className="mt-3">
        Overtaken: {node.overtaken_note}
      </Alert>
    )}
  </article>
);
