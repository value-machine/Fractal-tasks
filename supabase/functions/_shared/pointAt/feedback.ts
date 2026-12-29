import type { Db } from "./db.ts";
import { ProcessError } from "./processError.ts";

/**
 * Feedback about the app itself. A signed-in person (through their agent) sends it and sees what
 * became of it; a maintainer reads everyone's and settles it. The development backlog lives in the
 * repo, so a planned item only names its task there.
 */

export const FEEDBACK_KINDS = ["problem", "idea", "other"] as const;
/** new: nobody decided yet. planned: a task exists. shipped: live, the sender can check. */
export const FEEDBACK_STATES = ["new", "planned", "shipped", "closed"] as const;
export const FEEDBACK_LIMIT = 100;

type FeedbackState = (typeof FEEDBACK_STATES)[number];

export interface FeedbackInput {
  message: string;
  kind: (typeof FEEDBACK_KINDS)[number];
  page?: string;
  nodeId?: string;
}

export interface FeedbackItem {
  id: string;
  created_at: string;
  kind: FeedbackInput["kind"];
  message: string;
  sent_by: string | null;
  mine: boolean;
  page: string | null;
  node_id: string | null;
  state: FeedbackState;
  /** Title of the backlog task it became. */
  task: string | null;
  reply: string | null;
}

/** The stored status; "new" and "planned" are both open and differ in having a task. */
const STATUS: Record<FeedbackState, string> = {
  new: "open",
  planned: "open",
  shipped: "review",
  closed: "handled",
};

const STATE_SQL = `case when status = 'review' then 'shipped'
  when status in ('handled', 'completed') then 'closed'
  when task is not null then 'planned' else 'new' end`;

const itemColumns = (viewerParam: string) =>
  `id, created_at, kind, body as message, sent_by, user_id = ${viewerParam} as mine,
   page_url as page, node_id, ${STATE_SQL} as state, task, reply`;

export async function isMaintainer(db: Db, viewer: string): Promise<boolean> {
  const rows = await db.query("select 1 from contributors where user_id = $1 and is_maintainer", [
    viewer,
  ]);
  return rows.length > 0;
}

export async function saveFeedback(
  db: Db,
  viewer: string,
  input: FeedbackInput,
  sentBy: string
): Promise<FeedbackItem> {
  const [item] = await db.query<FeedbackItem>(
    `insert into app_feedback (user_id, body, kind, page_url, node_id, sent_by, environment)
     values ($1, $2, $3, $4, $5, $6, 'production') returning ${itemColumns("$1")}`,
    [
      viewer,
      input.message.trim(),
      input.kind,
      input.page ?? null,
      input.nodeId ?? null,
      sentBy.slice(0, 200),
    ]
  );
  return item;
}

/** Everyone's feedback for a maintainer, a person's own otherwise; oldest first. */
export async function readFeedback(
  db: Db,
  viewer: string,
  state?: FeedbackState
): Promise<{ scope: "everyone" | "own"; items: FeedbackItem[]; items_note?: string }> {
  const everyone = await isMaintainer(db, viewer);
  const items = await db.query<FeedbackItem>(
    `select ${itemColumns("$1")} from app_feedback
     where ($2 or user_id = $1) and ($3::text is null or ${STATE_SQL} = $3)
     order by created_at asc limit ${FEEDBACK_LIMIT}`,
    [viewer, everyone, state ?? null]
  );
  return {
    scope: everyone ? "everyone" : "own",
    items,
    ...(items.length === FEEDBACK_LIMIT && {
      items_note: `Only the ${FEEDBACK_LIMIT} oldest; there may be more. Filter by state.`,
    }),
  };
}

export async function settleFeedback(
  db: Db,
  viewer: string,
  input: { id: string; state: FeedbackState; task?: string; reply?: string }
): Promise<FeedbackItem> {
  if (!(await isMaintainer(db, viewer))) {
    throw new ProcessError("Only a maintainer of the app can settle feedback.");
  }
  if (input.state === "planned" && !input.task) {
    throw new ProcessError("Name the task it became, so it can be found again.");
  }
  if (input.state === "closed" && !input.reply) {
    throw new ProcessError("Say in reply why it is closed; the sender reads it.");
  }
  // Back to "new" forgets the task; every other state keeps the one it had.
  const [item] = await db.query<FeedbackItem>(
    `update app_feedback set status = $3,
       task = case when $4 = 'new' then null else coalesce($5, task) end,
       reply = coalesce($6, reply), updated_at = now()
     where id = $2 returning ${itemColumns("$1")}`,
    [viewer, input.id, STATUS[input.state], input.state, input.task ?? null, input.reply ?? null]
  );
  if (!item) throw new ProcessError(`No feedback with id ${input.id}`);
  return item;
}
