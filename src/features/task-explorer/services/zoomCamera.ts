import {
  ZOOM_CARD_LONG,
  type ExplorerPlacement,
} from "@/features/task-explorer/types/taskExplorer.types";

/** Where the camera looks (world units) and how many screen pixels one world unit takes. */
export interface ZoomCamera {
  x: number;
  y: number;
  z: number;
}

/**
 * The stage on screen: its full size, and the card rectangle inside it (the stage minus the
 * margin where threads leave the card). A focused card fills exactly this rectangle.
 */
export interface ZoomViewport {
  vw: number;
  vh: number;
  w: number;
  h: number;
  cx: number;
  cy: number;
}

/** World box around everything placed: [minX, minY, maxX, maxY]. */
export type ZoomBox = [number, number, number, number];

const longSide = (v: ZoomViewport): number => Math.max(v.w, v.h);

/** A card's world size: its long side follows its task's scale, its shape follows the screen. */
export function cardSize(scale: number, v: ZoomViewport): [number, number] {
  const long = scale * ZOOM_CARD_LONG;
  const aspect = v.w / v.h;
  return aspect >= 1 ? [long, long / aspect] : [long * aspect, long];
}

/** The zoom at which a card of this scale fills the card rectangle. */
export const fillZoom = (scale: number, v: ZoomViewport): number =>
  longSide(v) / (scale * ZOOM_CARD_LONG);

/** The camera that shows one task's card filling the screen. */
export const focusCamera = (at: ExplorerPlacement, v: ZoomViewport): ZoomCamera => ({
  x: at.x,
  y: at.y,
  z: fillZoom(at.scale, v),
});

/** The camera that shows the whole box with a little air. */
export function fitCamera(box: ZoomBox, v: ZoomViewport): ZoomCamera {
  const z = Math.min(v.w / (box[2] - box[0]), v.h / (box[3] - box[1])) * 0.94;
  return { x: (box[0] + box[2]) / 2, y: (box[1] + box[3]) / 2, z };
}

/** The world box around every placed card. */
export function boxAround(placed: Map<string, ExplorerPlacement>, v: ZoomViewport): ZoomBox {
  const box: ZoomBox = [Infinity, Infinity, -Infinity, -Infinity];
  for (const at of placed.values()) {
    const [w, h] = cardSize(at.scale, v);
    box[0] = Math.min(box[0], at.x - w / 2);
    box[1] = Math.min(box[1], at.y - h / 2);
    box[2] = Math.max(box[2], at.x + w / 2);
    box[3] = Math.max(box[3], at.y + h / 2);
  }
  return box;
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/** Keeps at least part of the tree in view however far someone pans. */
export function clampCamera(cam: ZoomCamera, box: ZoomBox, v: ZoomViewport): ZoomCamera {
  const mx = (v.w * 0.45) / cam.z;
  const my = (v.h * 0.45) / cam.z;
  return {
    z: cam.z,
    x: clamp(cam.x, box[0] - mx, box[2] + mx),
    y: clamp(cam.y, box[1] - my, box[3] + my),
  };
}

/** World point to screen point. */
export const toScreen = (
  cam: ZoomCamera,
  v: ZoomViewport,
  at: { x: number; y: number }
): { sx: number; sy: number } => ({
  sx: (at.x - cam.x) * cam.z + v.cx,
  sy: (at.y - cam.y) * cam.z + v.cy,
});

/** Zoom by `factor` keeping the world point under the screen point (px, py) where it is. */
export function zoomAt(
  cam: ZoomCamera,
  v: ZoomViewport,
  at: { px: number; py: number; z: number }
): ZoomCamera {
  const wx = (at.px - v.cx) / cam.z + cam.x;
  const wy = (at.py - v.cy) / cam.z + cam.y;
  return { z: at.z, x: wx - (at.px - v.cx) / at.z, y: wy - (at.py - v.cy) / at.z };
}

/** A flight between two cameras, sampled with t in [0, 1]; `length` sets its duration. */
export interface ZoomFlight {
  at: (t: number) => ZoomCamera;
  length: number;
}

const RHO = Math.SQRT2;

/** Both views share a centre: a plain exponential zoom. */
function zoomInPlace(from: ZoomCamera, to: ZoomCamera, v: ZoomViewport): ZoomFlight {
  const w0 = v.w / from.z;
  const s = Math.log(from.z / to.z) / RHO;
  const at = (t: number) => ({
    x: from.x + t * (to.x - from.x),
    y: from.y + t * (to.y - from.y),
    z: v.w / (w0 * Math.exp(RHO * t * s)),
  });
  return { at, length: Math.abs(s) };
}

/**
 * The smooth zoom-and-pan path of van Wijk and Nuij (2003), the curve map and whiteboard apps
 * use to fly between two views: it zooms out just enough to see both ends, then in.
 */
export function zoomFlight(from: ZoomCamera, to: ZoomCamera, v: ZoomViewport): ZoomFlight {
  const rho = RHO;
  const w0 = v.w / from.z;
  const w1 = v.w / to.z;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const d = Math.hypot(dx, dy);
  if (d < 1e-6 * w0) return zoomInPlace(from, to, v);
  const b0 = (w1 * w1 - w0 * w0 + 4 * d * d) / (4 * w0 * d);
  const b1 = (w1 * w1 - w0 * w0 - 4 * d * d) / (4 * w1 * d);
  const r0 = -Math.asinh(b0);
  const s = (-Math.asinh(b1) - r0) / rho;
  const at = (t: number) => {
    const u = (w0 / (2 * d)) * (Math.cosh(r0) * Math.tanh(rho * t * s + r0) - Math.sinh(r0));
    const w = (w0 * Math.cosh(r0)) / Math.cosh(rho * t * s + r0);
    return { x: from.x + u * dx, y: from.y + u * dy, z: v.w / w };
  };
  return { at, length: Math.abs(s) };
}

/** Ease in and out (cubic), so a flight starts and lands softly. */
export const easeInOut = (u: number): number =>
  u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
