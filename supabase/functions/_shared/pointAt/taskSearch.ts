import type { Db } from "./db.ts";
import type { NodeSummary } from "./store.ts";

/** What a search answers. The note is there when no task has all the words, and says how near these are. */
export interface TaskSearchResult {
  note?: string;
  tasks: NodeSummary[];
}

/** Partial matches are a hint, so fewer of them than of full matches. */
export const NEAREST_LIMIT = 10;

export const NEAREST_NOTES = {
  some: "No task has all of these words. These have some of them, the closest first; check whether one is what you mean.",
  none: "No task has any of the meaningful words in this search. Try other words for the same thing before you conclude that it does not exist.",
  excluded:
    "No task matches. A word is left out with a minus, so tasks with only some of the words were not looked up; search again without the minus to see them.",
};

/** Every word is compared with every matching task, so a pasted text must not count in full. */
const MAX_WORDS = 40;

/** "-word" asks to leave tasks out; matching on some of the words would bring them back. */
export const excludesWords = (query: string): boolean => /(^|\s)-\S/.test(query);

/**
 * Ids of tasks the viewer can see that have some of the words, those with the most different
 * words first. Filler words ("the", "voor") do not count: Postgres's own English and Dutch lists
 * decide, because the search column keeps every word. Only ids, so the caller reads the costly
 * summary columns for the few that are returned.
 *
 * Second any-word query beside `titleQuery` in overlapCandidates.ts (that one: open tasks only,
 * shared labels first). A third one must share a single any-word match.
 */
export async function nearestTaskIds(db: Db, query: string, limit: number): Promise<string[]> {
  const rows = await db.query<{ id: string }>(
    `with words as (
       select plainto_tsquery('simple', lexeme) as word
       from unnest(to_tsvector('simple', $1))
       where length(lexeme) > 1
         and ts_lexize('english_stem', lexeme) <> '{}'
         and ts_lexize('dutch_stem', lexeme) <> '{}'
       limit $3
     ), any_word as (
       select string_agg(word::text, ' | ')::tsquery as query from words
     )
     select n.id from visible_nodes n
     where n.search @@ (select query from any_word)
     order by (select count(*) from words where n.search @@ word) desc,
       ts_rank(n.search, (select query from any_word)) desc, n.updated_at desc, n.id
     limit $2`,
    [query, limit, MAX_WORDS]
  );
  return rows.map((r) => r.id);
}
