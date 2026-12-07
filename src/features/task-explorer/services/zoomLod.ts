import {
  cardSize,
  toScreen,
  type ZoomCamera,
  type ZoomViewport,
} from "@/features/task-explorer/services/zoomCamera";
import {
  EXPLORER_PER_PARENT,
  ZOOM_CARD_LONG,
  ZOOM_FULL_CAP,
  ZOOM_TITLE_CAP,
  type ExplorerNetwork,
  type ExplorerPlacement,
} from "@/features/task-explorer/types/taskExplorer.types";

/**
 * Level of detail, as games draw the distance: how a task is drawn follows how large its card is
 * on screen. Far: a dot. Then a plate (the card's shape, no text). Then a title card. Near: the
 * full card with all its text. Only the few largest get real text, so drawing cost stays flat
 * however many tasks the network holds.
 */
export type ZoomTier = "none" | "dot" | "plate" | "title" | "full";

export interface ZoomItem {
  id: string;
  sx: number;
  sy: number;
  /** On-screen card size in pixels. */
  w: number;
  h: number;
  long: number;
  visible: boolean;
  tier: ZoomTier;
  /** 0 to 1: how far the tier's text card has faded in over the stand-in below it. */
  fade: number;
}

/** Below this long side (px) a task is not drawn at all, unless it is marked. */
const MIN_DRAWN = 0.35;
/** Dots grow into plates between these long sides (px). */
export const PLATE_FROM = 18;
export const PLATE_TO = 46;

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

/** Where every placed task is on screen this frame, and whether it is in view at all. */
export function projectItems(
  placed: Map<string, ExplorerPlacement>,
  cam: ZoomCamera,
  v: ZoomViewport
): ZoomItem[] {
  const items: ZoomItem[] = [];
  for (const [id, at] of placed) {
    const { sx, sy } = toScreen(cam, v, at);
    const [cw, ch] = cardSize(at.scale, v);
    const w = cw * cam.z;
    const h = ch * cam.z;
    const visible =
      sx + w / 2 > -20 && sx - w / 2 < v.vw + 20 && sy + h / 2 > -20 && sy - h / 2 < v.vh + 20;
    items.push({
      id,
      sx,
      sy,
      w,
      h,
      long: at.scale * ZOOM_CARD_LONG * cam.z,
      visible,
      tier: "none",
      fade: 0,
    });
  }
  return items;
}

/** The card sizes (px) where text cards begin: title cards early, full cards once near full screen. */
function thresholds(v: ZoomViewport) {
  const longSide = Math.max(v.w, v.h);
  const aspect = Math.max(v.w / v.h, v.h / v.w);
  return { full: 0.63 * longSide, fullSpan: 0.07 * longSide, title: 54 * aspect, titleSpan: 16 };
}

/**
 * Gives each item its tier and returns the few that get real text, largest first: at most
 * ZOOM_FULL_CAP full cards and ZOOM_TITLE_CAP title cards; everything else is drawn on canvas.
 */
export function assignTiers(
  items: ZoomItem[],
  v: ZoomViewport,
  marked: Set<string>
): { full: ZoomItem[]; title: ZoomItem[] } {
  const t = thresholds(v);
  const inView = items.filter((i) => i.visible).sort((a, b) => b.long - a.long);
  const full = inView.filter((i) => i.long >= t.full).slice(0, ZOOM_FULL_CAP);
  for (const i of full)
    Object.assign(i, { tier: "full", fade: clamp01((i.long - t.full) / t.fullSpan) });
  const title = inView
    .filter((i) => i.tier === "none" && i.long >= t.title)
    .slice(0, ZOOM_TITLE_CAP);
  for (const i of title)
    Object.assign(i, { tier: "title", fade: clamp01((i.long - t.title) / t.titleSpan) });
  for (const i of inView) {
    if (i.tier !== "none") continue;
    if (i.long >= PLATE_FROM) i.tier = "plate";
    else if (i.long >= MIN_DRAWN || marked.has(i.id)) i.tier = "dot";
  }
  return { full, title };
}

/**
 * Data follows detail too: a task drawn with text whose parts are not loaded yet asks for its
 * window. Largest first and a few at a time, so a fast zoom does not flood the server.
 */
export function windowsWanted(
  items: ZoomItem[],
  network: ExplorerNetwork,
  loaded: Map<string, number>
): string[] {
  return items
    .filter((i) => i.tier === "full" || i.tier === "title")
    .filter((i) => {
      const t = network.tasks.get(i.id);
      return !!t && (loaded.get(i.id) ?? 0) < Math.min(t.child_count, EXPLORER_PER_PARENT);
    })
    .sort((a, b) => b.long - a.long)
    .slice(0, 4)
    .map((i) => i.id);
}
