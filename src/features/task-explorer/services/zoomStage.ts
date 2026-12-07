import {
  boxAround,
  clampCamera,
  easeInOut,
  fillZoom,
  fitCamera,
  focusCamera,
  zoomAt,
  zoomFlight,
  type ZoomBox,
  type ZoomCamera,
  type ZoomFlight,
  type ZoomViewport,
} from "@/features/task-explorer/services/zoomCamera";
import { drawZoomScene, type ZoomPalette } from "@/features/task-explorer/services/zoomDraw";
import {
  assignTiers,
  projectItems,
  windowsWanted,
  type ZoomItem,
} from "@/features/task-explorer/services/zoomLod";
import {
  ZOOM_SCROLL_ATTR,
  type ExplorerNetwork,
  type ExplorerPlacement,
} from "@/features/task-explorer/types/taskExplorer.types";

/** What the stage draws; replaced whenever the network, the focus or the person's tasks change. */
export interface ZoomStageScene {
  network: ExplorerNetwork;
  placed: Map<string, ExplorerPlacement>;
  loaded: Map<string, number>;
  focusId: string;
  mine: Set<string>;
}

/** What the stage tells the page: which cards need text, where to go, which windows to open. */
export interface ZoomStageEvents {
  onCards: (full: string[], title: string[]) => void;
  onFocus: (id: string, replace: boolean) => void;
  onWindows: (ids: string[]) => void;
  onHover: (hover: { id: string; x: number; y: number } | null) => void;
}

export interface ZoomStageElements {
  stage: HTMLElement;
  ground: HTMLElement;
  canvas: HTMLCanvasElement;
  cards: HTMLElement;
}

const SETTLE_MS = 240;
const MOVING_MS = 150;
const REVEAL_MS = 900;
const STEP = 1.8;

/**
 * How many title lines fit a title card, which has the screen's shape. The card is sized in
 * container units (TaskZoomView's TitleCard): 7 padding each side, a 9 high status row, a 4
 * gap, and 8.5 text at line height 1.25. Clamping to exactly what fits makes a cut-off title
 * end in "…" instead of being sliced by the card's edge.
 */
const titleLines = (heightPerWidth: number): number =>
  Math.max(1, Math.floor((heightPerWidth * 100 - 14 - 9 - 4 + 1) / (8.5 * 1.25)));

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
const reducedMotion = (): boolean => matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * One camera over a canvas (threads, dots, plates) and a few DOM cards (title cards and full
 * task cards), as whiteboard apps do. Plain TypeScript outside React: the frame loop runs at
 * screen rate, and React only re-renders when the set of text cards changes.
 */
export class ZoomStage {
  private readonly el: ZoomStageElements;
  private readonly events: ZoomStageEvents;
  private readonly ctx: CanvasRenderingContext2D;
  private scene: ZoomStageScene | null = null;
  private palette: ZoomPalette;
  private view: ZoomViewport = { vw: 1, vh: 1, w: 1, h: 1, cx: 0, cy: 0 };
  private cam: ZoomCamera | null = null;
  private box: ZoomBox = [-1, -1, 1, 1];
  private flight: { path: ZoomFlight; t0: number; ms: number; to: ZoomCamera } | null = null;
  private raf = 0;
  private lastInput = 0;
  private zoomedIn = false;
  private revealFrom = 0;
  private items: ZoomItem[] = [];
  private byId = new Map<string, ZoomItem>();
  private cardKey = "";
  private readonly cardEls = new Map<string, HTMLElement>();
  private readonly pointers = new Map<
    number,
    { x: number; y: number; sx: number; sy: number; moved: boolean; t: number; inCard: boolean }
  >();
  private pinch: { d: number; cx: number; cy: number } | null = null;
  private settleTimer = 0;
  private readonly cleanup: (() => void)[] = [];

  constructor(el: ZoomStageElements, events: ZoomStageEvents) {
    this.el = el;
    this.events = events;
    this.ctx = el.canvas.getContext("2d") as CanvasRenderingContext2D;
    this.palette = this.readPalette();
    this.listen();
    this.measure();
  }

  /** New network, focus or marks. A new focus flies there (or appears there, the first time). */
  setScene(scene: ZoomStageScene): void {
    const focusChanged = scene.focusId !== this.scene?.focusId;
    const hadFocus = !!this.scene?.placed.has(scene.focusId);
    this.scene = scene;
    this.box = boxAround(scene.placed, this.view);
    const at = scene.placed.get(scene.focusId);
    if (at && !this.cam) {
      this.cam = focusCamera(at, this.view);
      this.revealFrom = performance.now();
    } else if (at && (focusChanged || !hadFocus)) this.flyTo(focusCamera(at, this.view));
    this.kick();
  }

  registerCard(id: string, el: HTMLElement | null): void {
    if (el) {
      this.cardEls.set(id, el);
      this.kick();
    } else this.cardEls.delete(id);
  }

  /** The fixed zoom buttons: one step in or out around the middle of the screen. */
  zoomStep(direction: 1 | -1): void {
    if (!this.cam) return;
    const z = clamp(this.cam.z * (direction > 0 ? STEP : 1 / STEP), this.minZoom(), this.maxZoom());
    this.zoomedIn = direction > 0;
    this.flyTo({ ...this.cam, z }, 240);
    if (direction > 0) this.armSettle();
  }

  /** Back to the focused task, filling the screen. */
  backToFocus(): void {
    const at = this.scene?.placed.get(this.scene.focusId);
    if (at) this.flyTo(focusCamera(at, this.view));
  }

  /** Out to the whole tree. */
  showWhole(): void {
    if (this.scene?.placed.size) this.flyTo(fitCamera(this.box, this.view));
  }

  destroy(): void {
    cancelAnimationFrame(this.raf);
    clearTimeout(this.settleTimer);
    for (const off of this.cleanup) off();
  }

  /* ---------- camera ---------- */

  private minZoom(): number {
    return this.scene?.placed.size ? fitCamera(this.box, this.view).z * 0.6 : 1e-9;
  }

  private maxZoom(): number {
    let smallest = 1;
    for (const at of this.scene?.placed.values() ?? []) smallest = Math.min(smallest, at.scale);
    return fillZoom(smallest, this.view);
  }

  private flyTo(to: ZoomCamera, ms?: number): void {
    if (!this.cam) {
      this.cam = to;
      return this.kick();
    }
    const path = zoomFlight(this.cam, to, this.view);
    const duration = reducedMotion() ? 0 : (ms ?? clamp(path.length * 300, 380, 1500));
    this.flight = { path, t0: performance.now(), ms: duration, to };
    this.kick();
  }

  private zoomAtPoint({
    px,
    py,
    factor,
    cap,
  }: {
    px: number;
    py: number;
    factor: number;
    cap?: number;
  }): void {
    if (!this.cam) return;
    this.flight = null;
    const top = Math.max(this.cam.z, cap ?? this.maxZoom());
    const z = clamp(this.cam.z * factor, Math.min(this.minZoom(), this.cam.z), top);
    if (z === this.cam.z) return;
    this.zoomedIn = factor > 1;
    this.cam = clampCamera(zoomAt(this.cam, this.view, { px, py, z }), this.box, this.view);
    this.touched();
    this.armSettle();
  }

  private panBy(dx: number, dy: number): void {
    if (!this.cam) return;
    this.flight = null;
    this.cam = clampCamera(
      { x: this.cam.x - dx / this.cam.z, y: this.cam.y - dy / this.cam.z, z: this.cam.z },
      this.box,
      this.view
    );
    this.touched();
  }

  private touched(): void {
    this.lastInput = performance.now();
    this.kick();
  }

  /** After zooming in or panning stops: a card that nearly fills the screen settles to fill it. */
  private armSettle(): void {
    clearTimeout(this.settleTimer);
    this.settleTimer = window.setTimeout(() => this.settle(), SETTLE_MS);
  }

  private settle(): void {
    this.kick();
    if (this.scene)
      this.events.onWindows(windowsWanted(this.items, this.scene.network, this.scene.loaded));
    if (!this.zoomedIn || this.pointers.size || this.flight) return;
    const near = this.nearestFilling(0.8);
    if (!near || !this.scene) return;
    const at = this.scene.placed.get(near.id) as ExplorerPlacement;
    this.flyTo(focusCamera(at, this.view), 300);
    if (near.id !== this.scene.focusId) this.events.onFocus(near.id, true);
  }

  private nearestFilling(min: number): ZoomItem | null {
    const longSide = Math.max(this.view.w, this.view.h);
    let best: ZoomItem | null = null;
    let bestD = Infinity;
    for (const i of this.items) {
      const k = i.long / longSide;
      const d = Math.hypot(i.sx - this.view.cx, i.sy - this.view.cy);
      if (i.visible && k >= min && k <= 1.3 && d < bestD) [best, bestD] = [i, d];
    }
    return best;
  }

  /* ---------- frame ---------- */

  private kick(): void {
    if (!this.raf) this.raf = requestAnimationFrame((now) => this.frame(now));
  }

  private frame(now: number): void {
    this.raf = 0;
    const again = this.advanceFlight(now);
    const reveal = this.revealAt(now);
    if (!this.scene || !this.cam) return this.pendingFrame();
    this.items = projectItems(this.scene.placed, this.cam, this.view);
    this.byId = new Map(this.items.map((i) => [i.id, i]));
    const { full, title } = assignTiers(this.items, this.view, this.scene.mine);
    this.drawCanvas(reveal);
    this.placeCards(full, title, reveal);
    this.announceCards(full, title);
    if (again || reveal < 1 || now - this.lastInput < MOVING_MS) this.kick();
  }

  private advanceFlight(now: number): boolean {
    if (!this.flight) return false;
    const u = this.flight.ms ? Math.min(1, (now - this.flight.t0) / this.flight.ms) : 1;
    this.cam = u >= 1 ? this.flight.to : this.flight.path.at(easeInOut(u));
    if (u >= 1) this.flight = null;
    this.lastInput = now;
    return true;
  }

  private revealAt(now: number): number {
    if (!this.revealFrom || reducedMotion()) return 1;
    return clamp((now - this.revealFrom - 250) / REVEAL_MS, 0, 1);
  }

  /** Before the network arrives: the focused card alone, filling the screen. */
  private pendingFrame(): void {
    const id = this.scene?.focusId;
    if (!id) return;
    this.announceCards([{ id } as ZoomItem], []);
    const el = this.cardEls.get(id);
    if (!el) return;
    this.sizeFullCard(el);
    el.style.transform = `translate3d(${this.view.cx - this.view.w / 2}px,${this.view.cy - this.view.h / 2}px,0)`;
    el.style.opacity = "1";
    el.dataset.active = "true";
  }

  private drawCanvas(reveal: number): void {
    if (!this.scene) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawZoomScene({
      ctx: this.ctx,
      network: this.scene.network,
      byId: this.byId,
      palette: this.palette,
      mine: this.scene.mine,
      path: this.pathToFocus(),
      reveal,
      vw: this.view.vw,
      vh: this.view.vh,
    });
  }

  private pathCache: { focus: string; size: number; ids: Set<string> } | null = null;

  /** The focus and every task above it: the thread that is lit. */
  private pathToFocus(): Set<string> {
    const s = this.scene as ZoomStageScene;
    if (this.pathCache?.focus === s.focusId && this.pathCache.size === s.network.tasks.size)
      return this.pathCache.ids;
    const ids = new Set<string>();
    for (let id: string | null | undefined = s.focusId; id; id = s.network.tasks.get(id)?.parent_id)
      ids.add(id);
    this.pathCache = { focus: s.focusId, size: s.network.tasks.size, ids };
    return ids;
  }

  private placeCards(full: ZoomItem[], title: ZoomItem[], reveal: number): void {
    const moving = !!this.flight || performance.now() - this.lastInput < MOVING_MS;
    const alpha = (id: string) => (id === this.scene?.focusId ? 1 : reveal);
    for (const item of full) {
      const el = this.cardEls.get(item.id);
      if (el) this.placeFullCard(el, item, alpha(item.id));
    }
    for (const item of title) {
      const el = this.cardEls.get(item.id);
      if (el) this.placeTitleCard(el, item, { alpha: alpha(item.id), moving });
    }
  }

  private sizeFullCard(el: HTMLElement): void {
    el.style.width = `${this.view.w}px`;
    el.style.height = `${this.view.h}px`;
  }

  /** A full card is laid out once at full-screen size and scaled, so its text never reflows. */
  private placeFullCard(el: HTMLElement, item: ZoomItem, alpha: number): void {
    this.sizeFullCard(el);
    const k = item.w / this.view.w;
    el.style.transform = `translate3d(${item.sx - item.w / 2}px,${item.sy - item.h / 2}px,0) scale(${k})`;
    el.style.opacity = String(item.fade * alpha);
    const centred =
      Math.abs(item.sx - this.view.cx) < item.w / 2 &&
      Math.abs(item.sy - this.view.cy) < item.h / 2;
    el.dataset.active = String(k >= 0.86 && k <= 1.06 && centred);
  }

  /**
   * A title card is laid out at its on-screen size, so the title stays readable and reflows as
   * it grows. While the camera moves it keeps its last layout and scales, so a fast zoom never
   * pays for layout on every frame; it reflows once the camera rests.
   */
  private placeTitleCard(
    el: HTMLElement,
    item: ZoomItem,
    at: { alpha: number; moving: boolean }
  ): void {
    const laid = Number(el.dataset.laidWidth || 0);
    let k = 1;
    if (at.moving && laid) k = item.w / laid;
    else {
      el.style.width = `${Math.round(item.w)}px`;
      el.style.height = `${Math.round(item.h)}px`;
      el.dataset.laidWidth = String(Math.round(item.w));
    }
    el.style.transform = `translate3d(${item.sx - item.w / 2}px,${item.sy - item.h / 2}px,0) scale(${k})`;
    el.style.opacity = String(item.fade * at.alpha);
  }

  private announceCards(full: ZoomItem[], title: ZoomItem[]): void {
    const f = full.map((i) => i.id);
    const t = title.map((i) => i.id);
    const key = `${f.join(",")}|${t.join(",")}`;
    if (key === this.cardKey) return;
    this.cardKey = key;
    this.events.onCards(f, t);
  }

  /* ---------- size and colour ---------- */

  private measure(): void {
    const r = this.el.stage.getBoundingClientRect();
    const phone = r.width < 720;
    const ins = phone ? { t: 56, r: 10, b: 66, l: 10 } : { t: 60, r: 76, b: 28, l: 76 };
    const w = Math.max(1, r.width - ins.l - ins.r);
    const h = Math.max(1, r.height - ins.t - ins.b);
    const before = this.cam && this.nearestFilling(0.86);
    this.view = { vw: r.width, vh: r.height, w, h, cx: ins.l + w / 2, cy: ins.t + h / 2 };
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.el.canvas.width = Math.round(r.width * dpr);
    this.el.canvas.height = Math.round(r.height * dpr);
    if (this.scene) this.box = boxAround(this.scene.placed, this.view);
    const at = before && this.scene?.placed.get(before.id);
    if (at) this.cam = focusCamera(at, this.view);
    this.relayoutCards();
    this.kick();
  }

  /** After a resize: title cards lay out afresh, with as many title lines as now fit. */
  private relayoutCards(): void {
    for (const el of this.el.cards.children) delete (el as HTMLElement).dataset.laidWidth;
    const lines = titleLines(this.view.h / this.view.w);
    this.el.cards.style.setProperty("--zoom-title-lines", String(lines));
  }

  private readPalette(): ZoomPalette {
    const ground = getComputedStyle(this.el.ground);
    const paper = getComputedStyle(this.el.cards);
    const g = (name: string) => ground.getPropertyValue(name).trim();
    return {
      open: g("--muted-foreground"),
      reviewed: g("--info"),
      claimed: g("--warning"),
      done: g("--success"),
      overtaken: g("--border"),
      blocking: g("--destructive"),
      thread: g("--muted-foreground"),
      mark: g("--primary"),
      label: g("--foreground"),
      paper: paper.getPropertyValue("--card").trim(),
      ink: paper.getPropertyValue("--foreground").trim(),
    };
  }

  /* ---------- input ---------- */

  /** Not passive, so the wheel can stop the page from scrolling under the stage. */
  private on<K extends keyof HTMLElementEventMap>(
    target: HTMLElement | Window,
    type: K,
    fn: (e: HTMLElementEventMap[K]) => void
  ): void {
    const handler = fn as EventListener;
    target.addEventListener(type, handler, { passive: false });
    this.cleanup.push(() => target.removeEventListener(type, handler));
  }

  private listen(): void {
    const stage = this.el.stage;
    const resize = new ResizeObserver(() => this.measure());
    resize.observe(stage);
    this.cleanup.push(() => resize.disconnect());
    const theme = new MutationObserver(() => {
      this.palette = this.readPalette();
      this.kick();
    });
    theme.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "data-theme"],
    });
    this.cleanup.push(() => theme.disconnect());
    this.on(stage, "pointerdown", (e) => this.pointerDown(e));
    this.on(stage, "pointermove", (e) => this.pointerMove(e));
    this.on(stage, "pointerup", (e) => this.pointerUp(e));
    this.on(stage, "pointercancel", (e) => this.pointerUp(e));
    this.on(stage, "wheel", (e) => this.wheel(e));
    this.on(window, "keydown", (e) => this.key(e));
  }

  private local(e: { clientX: number; clientY: number }): [number, number] {
    const r = this.el.stage.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  }

  /** Inside the open card's scrolling text, or on the fixed controls: not the camera's. */
  private inCard(target: EventTarget | null): boolean {
    const el = target as HTMLElement | null;
    return !!el?.closest?.(`[data-active="true"] [${ZOOM_SCROLL_ATTR}]`);
  }

  private onControls(target: EventTarget | null): boolean {
    return !!(target as HTMLElement | null)?.closest?.("[data-zoom-controls]");
  }

  private pointerDown(e: PointerEvent): void {
    if (this.onControls(e.target)) return;
    const [x, y] = this.local(e);
    const inCard = this.inCard(e.target);
    this.pointers.set(e.pointerId, {
      x,
      y,
      sx: x,
      sy: y,
      moved: false,
      t: performance.now(),
      inCard,
    });
    if (this.pointers.size === 2) this.startPinch();
    if (!inCard || this.pointers.size === 2) {
      this.flight = null;
      this.el.stage.setPointerCapture?.(e.pointerId);
    }
    this.events.onHover(null);
  }

  private startPinch(): void {
    const [a, b] = [...this.pointers.values()];
    a.moved = b.moved = true;
    this.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 };
  }

  private pointerMove(e: PointerEvent): void {
    const p = this.pointers.get(e.pointerId);
    const [x, y] = this.local(e);
    if (!p) return this.hover(x, y, e);
    p.x = x;
    p.y = y;
    if (this.pinch && this.pointers.size === 2) return this.movePinch();
    if (p.inCard) return;
    if (!p.moved && Math.hypot(x - p.sx, y - p.sy) > 5) p.moved = true;
    if (p.moved) this.panBy(e.movementX || 0, e.movementY || 0);
  }

  private movePinch(): void {
    const [a, b] = [...this.pointers.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    const cx = (a.x + b.x) / 2;
    const cy = (a.y + b.y) / 2;
    const was = this.pinch as { d: number; cx: number; cy: number };
    this.panBy(cx - was.cx, cy - was.cy);
    if (was.d > 0) this.zoomAtPoint({ px: cx, py: cy, factor: d / was.d });
    this.pinch = { d, cx, cy };
  }

  private pointerUp(e: PointerEvent): void {
    const p = this.pointers.get(e.pointerId);
    if (!p) return;
    this.pointers.delete(e.pointerId);
    if (this.pointers.size < 2) this.pinch = null;
    const tap = e.type === "pointerup" && !p.moved && !p.inCard && performance.now() - p.t < 600;
    const hit = tap ? this.itemAt(p.x, p.y) : null;
    if (hit) this.events.onFocus(hit.id, false);
    else if (!this.pointers.size) this.armSettle();
  }

  /** The task under a screen point: the largest card containing it, else the nearest dot. */
  private itemAt(x: number, y: number): ZoomItem | null {
    let best: ZoomItem | null = null;
    let bestScore = Infinity;
    for (const i of this.items) {
      if (!i.visible || i.tier === "none") continue;
      const dx = Math.abs(x - i.sx);
      const dy = Math.abs(y - i.sy);
      const score =
        i.long >= 18
          ? dx <= Math.max(i.w / 2, 9) && dy <= Math.max(i.h / 2, 9)
            ? -i.long
            : Infinity
          : Math.hypot(dx, dy) <= 13
            ? Math.hypot(dx, dy)
            : Infinity;
      if (score < bestScore) [best, bestScore] = [i, score];
    }
    return best;
  }

  private wheel(e: WheelEvent): void {
    if (this.onControls(e.target)) return;
    const pinch = e.ctrlKey || e.metaKey;
    if (this.inCard(e.target) && !pinch) return;
    e.preventDefault();
    this.events.onHover(null);
    const [x, y] = this.local(e);
    const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
    const factor = pinch ? Math.exp(-dy * 0.01) : Math.exp(-clamp(dy, -120, 120) * 0.0022);
    this.zoomAtPoint({ px: x, py: y, factor, cap: this.fillCapAt(x, y) });
  }

  /** The wheel stops where the card under the pointer fills the screen, as on a whiteboard. */
  private fillCapAt(x: number, y: number): number | undefined {
    const under = this.itemAt(x, y);
    const at = under && under.long >= 18 ? this.scene?.placed.get(under.id) : undefined;
    return at ? fillZoom(at.scale, this.view) : undefined;
  }

  private hover(x: number, y: number, e: PointerEvent): void {
    if (e.pointerType !== "mouse" || this.inCard(e.target) || this.onControls(e.target)) return;
    const hit = this.itemAt(x, y);
    const small = hit && (hit.tier === "dot" || hit.tier === "plate");
    this.el.stage.style.cursor = hit ? "zoom-in" : "grab";
    this.events.onHover(small ? { id: hit.id, x, y } : null);
  }

  private readonly keys: Record<string, () => void> = {
    "+": () => this.zoomStep(1),
    "=": () => this.zoomStep(1),
    "-": () => this.zoomStep(-1),
    _: () => this.zoomStep(-1),
    "0": () => this.backToFocus(),
  };

  private key(e: KeyboardEvent): void {
    const typing = (e.target as HTMLElement | null)?.closest?.(
      "input,textarea,select,[contenteditable]"
    );
    if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
    this.keys[e.key]?.();
  }
}
