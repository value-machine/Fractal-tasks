import Graph from "graphology";
import { idNoise } from "@/features/task-explorer/services/explorerNetwork";
import type {
  ExplorerNetwork,
  ExplorerPlacement,
  ExplorerTask,
} from "@/features/task-explorer/types/taskExplorer.types";

/** Colours read from the theme tokens at draw time (WebGL cannot read CSS variables). */
export interface MyceliumPalette {
  open: string;
  reviewed: string;
  claimed: string;
  done: string;
  overtaken: string;
  blocking: string;
  thread: string;
  relation: Record<string, string>;
  label: string;
}

/** A task's colour: someone on it, done, overtaken, holding others up, or open. */
export function taskColour(t: ExplorerTask, p: MyceliumPalette): string {
  if (t.status === "done") return p.done;
  if (t.status === "overtaken") return p.overtaken;
  if (t.claimed_by || t.status === "in_progress") return p.claimed;
  if (t.blocks_open > 0) return p.blocking;
  return t.status === "reviewed" ? p.reviewed : p.open;
}

/** Stillness fades a task: a week idle is half as bright, never below a quarter. */
const stillness = (t: ExplorerTask): number =>
  t.status === "done" || t.status === "overtaken" ? 1 : Math.max(0.25, 1 / (1 + t.idle_days / 7));

/** Hex or rgb() colour with an alpha, for the WebGL renderer. */
export function withAlpha(colour: string, alpha: number): string {
  const hex = colour.trim().match(/^#([0-9a-f]{6})$/i);
  if (hex) {
    const n = parseInt(hex[1], 16);
    return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${alpha.toFixed(2)})`;
  }
  const rgb = colour.match(/^rgba?\(([^)]+)\)/);
  if (rgb) return `rgba(${rgb[1].split(",").slice(0, 3).join(",")},${alpha.toFixed(2)})`;
  return colour;
}

/** Nodes in graph units: a task's size follows its level, so each level is the same picture, smaller. */
const NODE_SIZE = 0.09;
const THREAD_SIZE = 0.012;
/** Long titles are cut so a label stays beside its task; the full title shows on hover. */
const LABEL_LENGTH = 56;
const short = (title: string): string =>
  title.length > LABEL_LENGTH ? `${title.slice(0, LABEL_LENGTH - 1).trimEnd()}…` : title;

export interface MyceliumNodeAttributes {
  x: number;
  y: number;
  size: number;
  color: string;
  label: string;
  /** Children not drawn yet: clicking opens the task's window. */
  closed: boolean;
  stub: boolean;
}

type MyceliumGraph = Graph<MyceliumNodeAttributes>;

/**
 * The graph the mycelium draws: placed tasks with threads to their parents, relations as
 * coloured threads, and the far ends of relations as small stubs beside the task they touch.
 */
export function buildMyceliumGraph(
  network: ExplorerNetwork,
  placed: Map<string, ExplorerPlacement>,
  palette: MyceliumPalette
): MyceliumGraph {
  const graph: MyceliumGraph = new Graph<MyceliumNodeAttributes>({ multi: true });
  addTasks(graph, { network, placed, palette });
  addParentThreads(graph, { network, placed, palette });
  addRelations(graph, { network, placed, palette });
  return graph;
}

interface Drawing {
  network: ExplorerNetwork;
  placed: Map<string, ExplorerPlacement>;
  palette: MyceliumPalette;
}

function addTasks(graph: MyceliumGraph, { network, placed, palette }: Drawing): void {
  for (const [id, at] of placed) {
    const t = network.tasks.get(id);
    if (!t) continue;
    const grows = 1 + Math.log2(1 + t.child_count) * 0.35 + Math.min(t.blocks_open, 5) * 0.15;
    graph.addNode(id, {
      x: at.x,
      y: at.y,
      size: NODE_SIZE * at.scale * grows,
      color: withAlpha(taskColour(t, palette), stillness(t)),
      label: t.hidden_children ? `${short(t.title)} (+${t.hidden_children})` : short(t.title),
      closed: t.hidden_children > 0,
      stub: false,
    });
  }
}

function addParentThreads(graph: MyceliumGraph, { network, placed, palette }: Drawing): void {
  graph.forEachNode((id) => {
    const t = network.tasks.get(id);
    const at = placed.get(id);
    if (!t?.parent_id || !at || !graph.hasNode(t.parent_id)) return;
    graph.addEdge(t.parent_id, id, { size: THREAD_SIZE * at.scale * 2.2, color: palette.thread });
  });
}

const titleOf = (network: ExplorerNetwork, id: string): string =>
  network.stubs.get(id)?.title ?? network.tasks.get(id)?.title ?? "";

/** The far end of a relation that is not drawn: a small stub beside the task it touches. */
function addStub(
  graph: MyceliumGraph,
  d: Drawing,
  ends: { inside: string; outside: string; colour: string }
) {
  const anchor = d.placed.get(ends.inside) as ExplorerPlacement;
  const angle = idNoise(ends.outside, 3) * Math.PI * 2;
  graph.addNode(ends.outside, {
    x: anchor.x + Math.cos(angle) * anchor.scale * 0.45,
    y: anchor.y + Math.sin(angle) * anchor.scale * 0.45,
    size: NODE_SIZE * anchor.scale * 0.6,
    color: withAlpha(ends.colour, 0.8),
    label: `↗ ${short(titleOf(d.network, ends.outside))}`,
    closed: true,
    stub: true,
  });
}

const smallerScale = (d: Drawing, a: string, b: string): number =>
  Math.min(d.placed.get(a)?.scale ?? 1, d.placed.get(b)?.scale ?? 1);

function addRelations(graph: MyceliumGraph, d: Drawing): void {
  for (const e of d.network.edges) {
    const fromIn = graph.hasNode(e.from_id);
    const inside = fromIn ? e.from_id : e.to_id;
    const outside = fromIn ? e.to_id : e.from_id;
    if (!graph.hasNode(inside)) continue;
    const colour = d.palette.relation[e.type] ?? d.palette.thread;
    if (!graph.hasNode(outside)) addStub(graph, d, { inside, outside, colour });
    graph.addEdge(e.from_id, e.to_id, {
      size: THREAD_SIZE * Math.max(smallerScale(d, inside, outside), 0.05) * 1.4,
      color: withAlpha(colour, 0.75),
    });
  }
}
