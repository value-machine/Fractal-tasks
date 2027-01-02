import type { Db } from "./db.ts";
import { ProcessError } from "./processError.ts";

/** Who carries out a leaf, as stored. */
export type LeafType = "agent" | "human";

/** The answers an agent gives for a step: who does it, or that it has to be split further. */
export const STEP_DOERS = ["person", "agent", "split"] as const;
export type StepDoer = (typeof STEP_DOERS)[number];

/** Who does a step, with what a leaf needs (PROCESS.md 3.3). */
export interface StepDoerInput {
  /** Left out by agents that do not know the field: the step is saved as undecided. */
  done_by?: StepDoer;
  done_check?: string | null;
  who?: string;
  what?: string;
  how?: string;
  /** Person only: what follows once it is done. */
  follow_up?: string;
}

/** Stored leaf type to the word agents read. */
export const DONE_BY = { human: "person", agent: "agent" } as const;
const LEAF_TYPE = { person: "human", agent: "agent" } as const;

const PERSON_FIELDS = ["who", "what", "how"] as const;

/** The fields a leaf of this type still misses; empty text counts as missing. */
export function missingLeafFields(type: LeafType, input: StepDoerInput): string[] {
  const needed =
    type === "human" ? (["done_check", ...PERSON_FIELDS] as const) : ["done_check" as const];
  return needed.filter((field) => !input[field]?.trim());
}

function problemWith({ title, ...step }: StepDoerInput & { title: string }): string | null {
  if (step.done_by !== "person" && [...PERSON_FIELDS, "follow_up" as const].some((f) => step[f])) {
    return `"${title}" has who, what, how or follow_up, which only go with done_by: "person"`;
  }
  if (!step.done_by || step.done_by === "split") return null;
  const missing = missingLeafFields(LEAF_TYPE[step.done_by], step);
  return missing.length
    ? `"${title}" needs ${missing.join(", ")} with done_by: "${step.done_by}"`
    : null;
}

/** Refuse incomplete answers before anything is written, naming every step at once. */
export function checkStepDoers(steps: (StepDoerInput & { title: string })[]): void {
  const problems = steps.map(problemWith).filter((p) => p !== null);
  if (!problems.length) return;
  throw new ProcessError(
    `Nothing was saved. ${problems.join("; ")}. Repeat the whole call with this corrected.`
  );
}

/** Turn a step into a leaf; the caller checked its fields. It is then no longer to split. */
export async function writeLeaf(
  db: Db,
  nodeId: string,
  leaf: Omit<StepDoerInput, "done_by"> & { type: LeafType }
): Promise<void> {
  await db.query(
    `update nodes set leaf_type = $2, done_check = $3, leaf_who = $4, leaf_what = $5, leaf_how = $6,
       leaf_follow_up = $7, unclear_reason = null, needs_split = false where id = $1`,
    [
      nodeId,
      leaf.type,
      leaf.done_check,
      leaf.who ?? null,
      leaf.what ?? null,
      leaf.how ?? null,
      leaf.type === "human" ? leaf.follow_up?.trim() || null : null,
    ]
  );
}

/** Record who does a step; `checkStepDoers` must have passed. */
export async function saveStepDoer(db: Db, nodeId: string, step: StepDoerInput): Promise<void> {
  if (!step.done_by) return;
  if (step.done_by === "split") {
    await db.query(`update nodes set needs_split = true where id = $1`, [nodeId]);
    return;
  }
  await writeLeaf(db, nodeId, { ...step, type: LEAF_TYPE[step.done_by] });
}

const HOW_TO_DECIDE =
  'mark_leaf with type "human" when it needs a person\'s access or presence, mark_leaf with type "agent" when an agent can finish it in one run, or update_node with done_by "split" when it still has to be split';

/** Asks the agent to settle the steps already on a person's list that say nothing. */
export const undecidedNote = (count: number, atLeast: boolean): string =>
  `${atLeast ? "At least " : ""}${count} of these steps do not say who does them (done_by "undecided", not blocked, no children), so the person does not see them as theirs to do. ` +
  `Propose an answer for each to the person and record it only once they agree: ${HOW_TO_DECIDE}.`;

/** New steps that came without an answer, named so the agent can still give one. */
export interface UndecidedSteps {
  note: string;
  steps: { id: string; title: string }[];
}

/** The part of a reply that names the new steps nobody was chosen for; empty when all have one. */
export function undecidedReply(
  created: { node: { id: string; title: string }; done_by?: StepDoer }[]
): { undecided?: UndecidedSteps } {
  const steps = created
    .filter((step) => !step.done_by)
    .map(({ node }) => ({ id: node.id, title: node.title }));
  if (!steps.length) return {};
  return {
    undecided: {
      note: `Saved, but nothing says who does these steps, so a person cannot see which are theirs to do. Settle each now: ${HOW_TO_DECIDE}. Next time pass done_by with the step.`,
      steps,
    },
  };
}
