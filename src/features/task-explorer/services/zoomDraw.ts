import { idNoise } from "@/features/task-explorer/services/explorerNetwork";
import { PLATE_FROM, PLATE_TO, type ZoomItem } from "@/features/task-explorer/services/zoomLod";
import type {
  ExplorerNetwork,
  ExplorerTask,
} from "@/features/task-explorer/types/taskExplorer.types";

/** Colours read from the theme tokens when the stage mounts (a canvas cannot read CSS variables). */
export interface ZoomPalette {
  open: string;
  reviewed: string;
  claimed: string;
  done: string;
  overtaken: string;
  blocking: string;
  paper: string;
  ink: string;
  thread: string;
  mark: string;
  label: string;
}

/** A task's colour: someone on it, done, overtaken, holding others up, or open. */
export function taskColour(t: ExplorerTask, p: ZoomPalette): string {
  if (t.status === "done") return p.done;
  if (t.status === "overtaken") return p.overtaken;
  if (t.claimed_by || t.status === "in_progress") return p.claimed;
  if (t.blocks_open > 0) return p.blocking;
  return t.status === "reviewed" ? p.reviewed : p.open;
}

/** Stillness fades a task: a week idle is half as bright, never below a third. */
const stillness = (t: ExplorerTask): number =>
  t.status === "done" || t.status === "overtaken" ? 1 : Math.max(0.35, 1 / (1 + t.idle_days / 7));

export interface ZoomScene {
  ctx: CanvasRenderingContext2D;
  network: ExplorerNetwork;
  byId: Map<string, ZoomItem>;
  palette: ZoomPalette;
  /** The person's own tasks (ringed) and the path from the goal to the focus (lit). */
  mine: Set<string>;
  path: Set<string>;
  /** 0 to 1 while the tree fades in around a freshly opened card. */
  reveal: number;
  vw: number;
  vh: number;
}

const LABEL_CAP = 10;
const smoothstep = (a: number, b: number, v: number): number => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Draws everything the cards do not: threads, relations, dots, plates and a few labels. */
export function drawZoomScene(s: ZoomScene): void {
  const { ctx } = s;
  ctx.clearRect(0, 0, s.vw, s.vh);
  ctx.lineCap = "round";
  drawThreads(s);
  drawRelations(s);
  const labelled: ZoomItem[] = [];
  for (const item of s.byId.values()) {
    if (!item.visible || item.tier === "none" || (item.tier === "full" && item.fade >= 1)) continue;
    const t = s.network.tasks.get(item.id);
    if (!t) continue;
    if (item.long < PLATE_FROM) drawDot(s, item, t);
    else drawPlate(s, item, t);
    if (item.tier === "plate" && item.long >= 30) labelled.push(item);
  }
  drawLabels(s, labelled);
  ctx.globalAlpha = 1;
}

const alphaOf = (s: ZoomScene, id: string): number => (s.path.has(id) ? 1 : s.reveal);

const offScreen = (s: ZoomScene, a: ZoomItem, b: ZoomItem): boolean =>
  Math.max(a.sx, b.sx) < 0 ||
  Math.min(a.sx, b.sx) > s.vw ||
  Math.max(a.sy, b.sy) < 0 ||
  Math.min(a.sy, b.sy) > s.vh;

/** A thread bends a little, the same way every time, so the tree looks grown, not ruled. */
function threadPath(ctx: CanvasRenderingContext2D, child: ZoomItem, parent: ZoomItem): void {
  const bend = (idNoise(child.id, 5) - 0.5) * 0.22;
  const dx = child.sx - parent.sx;
  const dy = child.sy - parent.sy;
  ctx.beginPath();
  ctx.moveTo(parent.sx, parent.sy);
  ctx.quadraticCurveTo(
    (child.sx + parent.sx) / 2 - dy * bend,
    (child.sy + parent.sy) / 2 + dx * bend,
    child.sx,
    child.sy
  );
}

function drawThreads(s: ZoomScene): void {
  const { ctx } = s;
  for (const child of s.byId.values()) {
    const t = s.network.tasks.get(child.id);
    const parent = t?.parent_id ? s.byId.get(t.parent_id) : undefined;
    if (!parent || child.long < 0.3 || offScreen(s, child, parent)) continue;
    const lit = s.path.has(child.id);
    const width = Math.min(4.5, Math.max(lit ? 1.6 : 0.5, child.long * 0.03));
    threadPath(ctx, child, parent);
    ctx.globalAlpha = lit ? 1 : 0.5 * alphaOf(s, child.id);
    ctx.strokeStyle = lit ? s.palette.mark : s.palette.thread;
    ctx.lineWidth = width;
    ctx.stroke();
  }
}

/** "Blocked by" relations as dashed threads between the tasks they join. */
function drawRelations(s: ZoomScene): void {
  const { ctx } = s;
  ctx.setLineDash([5, 5]);
  ctx.lineWidth = 1.1;
  ctx.strokeStyle = s.palette.blocking;
  for (const e of s.network.edges) {
    const a = s.byId.get(e.from_id);
    const b = s.byId.get(e.to_id);
    if (e.type !== "blocked_by" || !a || !b || offScreen(s, a, b) || (a.long < 2 && b.long < 2))
      continue;
    ctx.globalAlpha = 0.6 * s.reveal;
    ctx.beginPath();
    ctx.moveTo(a.sx, a.sy);
    ctx.lineTo(b.sx, b.sy);
    ctx.stroke();
  }
  ctx.setLineDash([]);
}

function drawDot(s: ZoomScene, item: ZoomItem, t: ExplorerTask): void {
  const { ctx } = s;
  const r = Math.min(7, Math.max(0.9, item.long * 0.1));
  ctx.globalAlpha = alphaOf(s, item.id);
  if (s.mine.has(item.id) || s.path.has(item.id)) {
    ctx.strokeStyle = s.palette.mark;
    ctx.lineWidth = s.mine.has(item.id) ? 1.8 : 1;
    ctx.beginPath();
    ctx.arc(item.sx, item.sy, Math.max(r + 3.5, 6), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha *= stillness(t);
  ctx.fillStyle = taskColour(t, s.palette);
  ctx.beginPath();
  ctx.arc(item.sx, item.sy, r, 0, Math.PI * 2);
  ctx.fill();
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  box: [number, number, number, number],
  r: number
) {
  ctx.beginPath();
  ctx.roundRect(box[0], box[1], box[2], box[3], Math.max(0, Math.min(r, box[2] / 2, box[3] / 2)));
}

/** A plate: the card's shape with its status colour, growing out of the dot; no text. */
function drawPlate(s: ZoomScene, item: ZoomItem, t: ExplorerTask): void {
  const { ctx } = s;
  const grow = smoothstep(PLATE_FROM, PLATE_TO, item.long);
  const r = Math.min(7, item.long * 0.1);
  const w = 2 * r + (item.w - 2 * r) * grow;
  const h = 2 * r + (item.h - 2 * r) * grow;
  const box: [number, number, number, number] = [item.sx - w / 2, item.sy - h / 2, w, h];
  const radius = Math.min(w, h) / 2 + (Math.min(8, item.long * 0.03) - Math.min(w, h) / 2) * grow;
  ctx.globalAlpha = alphaOf(s, item.id) * (1 - item.fade);
  ctx.fillStyle = grow < 0.5 ? taskColour(t, s.palette) : s.palette.paper;
  roundRect(ctx, box, radius);
  ctx.fill();
  if (grow >= 0.5) drawPlateMarks(s, t, box);
  if (s.mine.has(item.id) || s.path.has(item.id)) drawPlateRing(s, item.id, { box, radius });
}

/** Ring round a plate that is the person's own (thick) or on the lit path (thin). */
function drawPlateRing(
  s: ZoomScene,
  id: string,
  at: { box: [number, number, number, number]; radius: number }
): void {
  const [x, y, w, h] = at.box;
  s.ctx.strokeStyle = s.palette.mark;
  s.ctx.lineWidth = s.mine.has(id) ? 2.5 : 1.2;
  roundRect(s.ctx, [x - 1.5, y - 1.5, w + 3, h + 3], at.radius + 1.5);
  s.ctx.stroke();
}

/** The status dot and two grey bars a title card will have, drawn as shapes until it does. */
function drawPlateMarks(
  s: ZoomScene,
  t: ExplorerTask,
  box: [number, number, number, number]
): void {
  const { ctx } = s;
  const u = box[2] * 0.09;
  ctx.fillStyle = taskColour(t, s.palette);
  ctx.beginPath();
  ctx.arc(box[0] + u * 1.3, box[1] + u * 1.3, u * 0.45, 0, Math.PI * 2);
  ctx.fill();
  const bar = Math.max(1.5, box[3] * 0.07);
  ctx.globalAlpha *= 0.45;
  ctx.fillStyle = s.palette.ink;
  ctx.fillRect(box[0] + u * 0.8, box[1] + u * 2.5, box[2] * 0.72, bar);
  ctx.fillRect(box[0] + u * 0.8, box[1] + u * 2.5 + bar * 2, box[2] * 0.5, bar);
}

/** Two short lines under the largest plates, so an overview still reads (capped, canvas text). */
function drawLabels(s: ZoomScene, plates: ZoomItem[]): void {
  const { ctx } = s;
  ctx.font = "500 11px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillStyle = s.palette.label;
  const max = s.vw < 720 ? 17 : 26;
  for (const item of plates.sort((a, b) => b.long - a.long).slice(0, LABEL_CAP)) {
    const title = s.network.tasks.get(item.id)?.title ?? "";
    ctx.globalAlpha = 0.82 * alphaOf(s, item.id) * (1 - item.fade);
    wrapTwoLines(title, max).forEach((line, i) =>
      ctx.fillText(line, item.sx, item.sy + item.h / 2 + 6 + i * 13)
    );
  }
}

/** A title cut into at most two lines of about `max` characters. */
export function wrapTwoLines(title: string, max: number): string[] {
  const lines = [""];
  for (const word of title.split(" ")) {
    const last = lines.length - 1;
    const joined = `${lines[last]} ${word}`.trim();
    if (joined.length <= max) lines[last] = joined;
    else if (lines.length < 2) lines.push(word);
    else return [lines[0], `${lines[1]}…`];
  }
  return lines;
}
