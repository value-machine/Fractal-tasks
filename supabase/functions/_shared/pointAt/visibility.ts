import type { Db } from "./db.ts";

/**
 * What one person may learn about tasks other people keep private: that open ones exist, as a
 * number. Reads of a task itself go through the visible_nodes view; these expressions are for
 * counting what that view leaves out.
 */

/** Who can see a task: everyone, or only its owner and the owner's agents. */
export type Visibility = "public" | "private";

/** SQL condition: the viewer may see task `alias`. The same rule as the visible_nodes view. */
export const seenSql = (alias: string) => `(${alias}.visibility = 'public'
  or ${alias}.owner_user_id::text = nullif(current_setting('point_at.viewer', true), ''))`;

/** SQL condition: the viewer may not see task `alias` (also when nobody is signed in). */
export const unseenSql = (alias: string) => `(${seenSql(alias)} is not true)`;

/**
 * Joins the child counts of task `n` as `kids`: the children the viewer can see, how many of those
 * are closed, and how many open ones others keep private. One pass over the children; a count per
 * column made the home page several times slower on a large tree (measured 2027-01-02).
 */
export const CHILD_COUNTS_JOIN = `left join lateral (
    select count(*) filter (where ${seenSql("c")})::int as child_count,
      count(*) filter (where ${seenSql("c")} and c.status in ('done','overtaken'))::int
        as done_child_count,
      count(*) filter (where ${unseenSql("c")} and c.status not in ('done','overtaken'))::int
        as unseen_open_child_count
    from nodes c where c.parent_id = n.id
  ) kids on true`;

/** Second copy for the site, which cannot import this file: `src/shared/utils/describePrivateSteps.ts`. */
export const countPrivateSteps = (n: number) => `${n} private ${n === 1 ? "step" : "steps"}`;

/** Hold a task's row until the transaction ends, so adding a step and closing it take turns. */
export async function lockNode(db: Db, id: string): Promise<void> {
  await db.query(`select 1 from nodes where id = $1 for update`, [id]);
}

/**
 * Hold a task and everything below it, and return their ids. Adding a step locks the task it goes
 * under, so a step added meanwhile is waited for and found by the next read.
 */
export async function lockTree(db: Db, rootId: string): Promise<string[]> {
  let ids: string[] = [];
  for (;;) {
    const rows = await db.query<{ id: string }>(
      `select id from nodes where id in (
         with recursive below as (
           select id from nodes where id = $1
           union all
           select c.id from nodes c join below b on c.parent_id = b.id
         ) select id from below)
       order by id for update`,
      [rootId]
    );
    if (rows.length === ids.length) return ids;
    ids = rows.map((r) => r.id);
  }
}

/**
 * The open children that keep a task from being done: public ones, and private ones of the
 * task's own owner. Someone else's private step never does, whoever asks, so a stranger cannot
 * hold a goal open. `title` is null for the ones the viewer may not see.
 */
export function openHolders(db: Db, id: string): Promise<{ title: string | null }[]> {
  return db.query<{ title: string | null }>(
    `select case when ${seenSql("c")} then c.title end as title
     from nodes p join nodes c on c.parent_id = p.id
     where p.id = $1 and c.status not in ('done','overtaken')
       and (c.visibility = 'public' or c.owner_user_id = p.owner_user_id)
     order by c.created_at, c.id`,
    [id]
  );
}
