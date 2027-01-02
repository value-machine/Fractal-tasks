import type { Db } from "./db.ts";
import type { LeafType, Status } from "./store.ts";
import { CHILD_COUNTS_JOIN } from "./visibility.ts";

/**
 * The window of the task network around one task, for views that open any tree a piece at a
 * time (the dive and the mycelium, owner decision 2026-12-03). Every read is bounded by the
 * window, never by the size of the tree: a few levels down, at most NEIGHBOURHOOD_PER_PARENT
 * children per task (the rest is a count), the path up, and the relations that leave the
 * window as stubs. A client opens further by asking for the window of another task.
 */

/** Children shown per task; the rest is counted in hidden_children. */
export const NEIGHBOURHOOD_PER_PARENT = 24;
/** Levels below the focus; more makes the window grow by PER_PARENT per level. */
export const NEIGHBOURHOOD_MAX_DEPTH = 3;
/** Relations returned for one window, newest first. */
const RELATION_LIMIT = 400;

/** One task in a window: enough to draw it, place it among its siblings and show its state. */
export interface NeighbourhoodNode {
  id: string;
  parent_id: string | null;
  title: string;
  status: Status;
  leaf_type: LeafType | null;
  claimed_by: string | null;
  /** Levels below the focus (the focus is 0, ancestors are negative). */
  depth: number;
  /** Place among its visible siblings, oldest first: a stable slot for layouts. */
  sibling_index: number;
  child_count: number;
  /** Children the reader can see that are not in this window. */
  hidden_children: number;
  /** Open children that other people keep private: a number, never what or whose. */
  unseen_open_child_count: number;
  idle_days: number;
  blocks_open: number;
}

/** A task at the far end of a relation that leaves the window; opening it loads its window. */
export interface NeighbourhoodStub {
  id: string;
  parent_id: string | null;
  title: string;
  status: Status;
}

export interface NeighbourhoodEdge {
  from_id: string;
  to_id: string;
  type: string;
}

export interface Neighbourhood {
  focus_id: string;
  /** The focus's ancestors, root first. */
  path: NeighbourhoodNode[];
  /** The focus and the tasks below it in the window, level by level. */
  nodes: NeighbourhoodNode[];
  stubs: NeighbourhoodStub[];
  edges: NeighbourhoodEdge[];
}

const NODE_FIELDS = `
  n.id, n.parent_id, n.title, n.status, n.leaf_type, claim.actor as claimed_by,
  kids.child_count, kids.unseen_open_child_count,
  floor(extract(epoch from (now() - greatest(n.updated_at,
    coalesce((select max(e.created_at) from node_events e where e.node_id = n.id), n.updated_at))
  )) / 86400)::int as idle_days,
  (select count(*)::int from node_relations br join visible_nodes bf on bf.id = br.from_id
    where br.to_id = n.id and br.type = 'blocked_by'
      and bf.status not in ('done','overtaken')) as blocks_open`;

const JOINS = `left join node_assignments claim
  on claim.node_id = n.id and claim.role = 'claimed' and claim.ended_at is null
  ${CHILD_COUNTS_JOIN}`;

type Row = Omit<NeighbourhoodNode, "depth" | "hidden_children">;

const withDepth = (rows: Row[], depth: number, shown: Map<string, number>): NeighbourhoodNode[] =>
  rows.map((r) => ({
    ...r,
    depth,
    hidden_children: Math.max(0, r.child_count - (shown.get(r.id) ?? 0)),
  }));

/** The window around `focusId`; `depth` is clamped to 0..NEIGHBOURHOOD_MAX_DEPTH. */
export async function readNeighbourhood(
  db: Db,
  focusId: string,
  depth: number
): Promise<Neighbourhood | null> {
  const levels = Math.max(0, Math.min(NEIGHBOURHOOD_MAX_DEPTH, Math.floor(depth)));
  const [focus] = await db.query<Row>(
    `select ${NODE_FIELDS},
       (select count(*)::int from visible_nodes s where s.parent_id is not distinct from n.parent_id
          and (s.created_at, s.id) < (n.created_at, n.id)) as sibling_index
     from visible_nodes n ${JOINS} where n.id = $1`,
    [focusId]
  );
  if (!focus) return null;

  const levelRows: Row[][] = [[focus]];
  for (let level = 1; level <= levels; level++) {
    const parentIds = levelRows[level - 1].filter((r) => r.child_count > 0).map((r) => r.id);
    if (!parentIds.length) break;
    levelRows.push(
      await db.query<Row>(
        `select * from (
           select ${NODE_FIELDS},
             (row_number() over (partition by n.parent_id order by n.created_at, n.id) - 1)::int
               as sibling_index
           from visible_nodes n ${JOINS} where n.parent_id = any($1::uuid[])
         ) w where w.sibling_index < $2
         order by w.parent_id, w.sibling_index`,
        [parentIds, NEIGHBOURHOOD_PER_PARENT]
      )
    );
  }

  const shown = new Map<string, number>();
  for (const rows of levelRows.slice(1)) {
    for (const r of rows)
      if (r.parent_id) shown.set(r.parent_id, (shown.get(r.parent_id) ?? 0) + 1);
  }
  const nodes = levelRows.flatMap((rows, level) => withDepth(rows, level, shown));
  const path = await readPath(db, focus);
  return { focus_id: focusId, path, nodes, ...(await readEdges(db, [...path, ...nodes])) };
}

/** Ancestors of the focus, root first, each with its own place among its siblings. */
async function readPath(db: Db, focus: Row): Promise<NeighbourhoodNode[]> {
  if (!focus.parent_id) return [];
  const rows = await db.query<Row & { up: number }>(
    `with recursive up as (
       select id, parent_id, 1 as up from visible_nodes where id = $1
       union all
       select p.id, p.parent_id, up.up + 1 from visible_nodes p join up on p.id = up.parent_id
     )
     select ${NODE_FIELDS}, up.up,
       (select count(*)::int from visible_nodes s where s.parent_id is not distinct from n.parent_id
          and (s.created_at, s.id) < (n.created_at, n.id)) as sibling_index
     from up join visible_nodes n on n.id = up.id ${JOINS}
     order by up.up desc`,
    [focus.parent_id]
  );
  // An ancestor shows one child here (the next step down the path).
  return rows.map(({ up, ...r }) => ({
    ...r,
    depth: -up,
    hidden_children: Math.max(0, r.child_count - 1),
  }));
}

/** Relations touching the window; ends outside it come back as stubs. */
async function readEdges(
  db: Db,
  inWindow: NeighbourhoodNode[]
): Promise<{ edges: NeighbourhoodEdge[]; stubs: NeighbourhoodStub[] }> {
  const ids = inWindow.map((n) => n.id);
  const edges = await db.query<NeighbourhoodEdge>(
    `select r.from_id, r.to_id, r.type from node_relations r
     join visible_nodes f on f.id = r.from_id join visible_nodes t on t.id = r.to_id
     where r.from_id = any($1::uuid[]) or r.to_id = any($1::uuid[])
     order by r.created_at desc limit $2`,
    [ids, RELATION_LIMIT]
  );
  const known = new Set(ids);
  const outside = [
    ...new Set(edges.flatMap((e) => [e.from_id, e.to_id]).filter((id) => !known.has(id))),
  ];
  const stubs = outside.length
    ? await db.query<NeighbourhoodStub>(
        `select id, parent_id, title, status from visible_nodes where id = any($1::uuid[])`,
        [outside]
      )
    : [];
  return { edges, stubs };
}
