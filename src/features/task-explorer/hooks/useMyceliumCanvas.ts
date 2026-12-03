import { useEffect, useRef, useState } from "react";
import Graph from "graphology";
import Sigma from "sigma";
import { drawDiscNodeLabel } from "sigma/rendering";
import type { EdgeDisplayData } from "sigma/types";
import {
  buildMyceliumGraph,
  withAlpha,
  type MyceliumNodeAttributes,
  type MyceliumPalette,
} from "@/features/task-explorer/services/myceliumGraph";
import type {
  ExplorerNetwork,
  ExplorerPlacement,
} from "@/features/task-explorer/types/taskExplorer.types";

/** Theme tokens each part of the mycelium is drawn with (read from the canvas's own scope). */
const TOKENS = {
  open: "--muted-foreground",
  reviewed: "--info",
  claimed: "--warning",
  done: "--success",
  overtaken: "--border",
  blocking: "--destructive",
  thread: "--muted-foreground",
  label: "--foreground",
} as const;
const RELATION_TOKENS: Record<string, string> = {
  blocked_by: "--destructive",
  also_serves: "--success",
  alternative_to: "--info",
  replaces: "--warning",
  duplicate_of: "--warning",
  related_to: "--primary",
  overtakes: "--foreground",
};

function readPalette(el: HTMLElement): MyceliumPalette {
  const style = getComputedStyle(el);
  const read = (name: string) => style.getPropertyValue(name).trim();
  const relation = Object.fromEntries(
    Object.entries(RELATION_TOKENS).map(([type, token]) => [type, read(token)])
  );
  const base = Object.fromEntries(
    Object.entries(TOKENS).map(([key, token]) => [key, read(token)])
  ) as Omit<MyceliumPalette, "relation">;
  return { ...base, thread: withAlpha(base.thread, 0.45), relation };
}

/** The visible graph spans about this much around the frame (children reach 1, plus wobble). */
const FRAME_EXTENT = 1.5;

interface Options {
  network: ExplorerNetwork;
  placed: Map<string, ExplorerPlacement>;
  focusId: string;
  onOpen: (id: string) => void;
}

/**
 * Runs the WebGL mycelium in `containerRef`: draws the placed network, fades everything but a
 * hovered task's threads, opens a task on click and glides the camera to the focus, zoomed so
 * the focus's own children fill the view.
 */
export function useMyceliumCanvas({ network, placed, focusId, onOpen }: Options) {
  const containerRef = useRef<HTMLDivElement>(null);
  const sigmaRef = useRef<Sigma<MyceliumNodeAttributes> | null>(null);
  const graphRef = useRef(new Graph<MyceliumNodeAttributes>({ multi: true }));
  const hoverRef = useRef<{ id: string; near: Set<string> } | null>(null);
  const openRef = useRef(onOpen);
  const [hovered, setHovered] = useState<string | null>(null);

  useEffect(() => {
    openRef.current = onOpen;
  }, [onOpen]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const palette = readPalette(el);
    const sigma: Sigma<MyceliumNodeAttributes> = new Sigma(graphRef.current, el, {
      itemSizesReference: "positions",
      zoomToSizeRatioFunction: (ratio) => ratio,
      minCameraRatio: 0.0005,
      maxCameraRatio: 3,
      labelColor: { color: palette.label },
      labelFont: getComputedStyle(el).fontFamily,
      labelRenderedSizeThreshold: 7,
      labelGridCellSize: 140,
      // The default hover draws a light box behind the label; on the dark canvas a plain label reads.
      defaultDrawNodeHover: drawDiscNodeLabel,
      hideEdgesOnMove: false,
      zIndex: true,
      nodeReducer: (node, data) => {
        const h = hoverRef.current;
        if (!h) return data;
        if (h.near.has(node)) return { ...data, zIndex: 1, forceLabel: node === h.id };
        return { ...data, color: withAlpha(data.color, 0.12), label: null, zIndex: 0 };
      },
      edgeReducer: (edge, data): Partial<EdgeDisplayData> => {
        const h = hoverRef.current;
        if (!h) return data;
        const g = graphRef.current;
        return h.near.has(g.source(edge)) && h.near.has(g.target(edge))
          ? data
          : { ...data, color: withAlpha(data.color, 0.08) };
      },
    });
    sigma.setCustomBBox({ x: [-FRAME_EXTENT, FRAME_EXTENT], y: [-FRAME_EXTENT, FRAME_EXTENT] });
    sigma.on("clickNode", ({ node }: { node: string }) => openRef.current(node));
    sigma.on("enterNode", ({ node }: { node: string }) => {
      const g = graphRef.current;
      hoverRef.current = { id: node, near: new Set([node, ...g.neighbors(node)]) };
      setHovered(node);
      sigma.refresh({ skipIndexation: true });
    });
    sigma.on("leaveNode", () => {
      hoverRef.current = null;
      setHovered(null);
      sigma.refresh({ skipIndexation: true });
    });
    sigmaRef.current = sigma;
    return () => {
      sigma.kill();
      sigmaRef.current = null;
    };
  }, []);

  useEffect(() => {
    const sigma = sigmaRef.current;
    const el = containerRef.current;
    if (!sigma || !el) return;
    graphRef.current = buildMyceliumGraph(network, placed, readPalette(el));
    sigma.setGraph(graphRef.current);
    // Index now, so the camera effect below can read the focus's display position.
    sigma.refresh();
  }, [network, placed]);

  useEffect(() => {
    const sigma = sigmaRef.current;
    const at = placed.get(focusId);
    if (!sigma || !at) return;
    const shown = sigma.getNodeDisplayData(focusId);
    if (!shown) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    void sigma
      .getCamera()
      .animate(
        { x: shown.x, y: shown.y, ratio: Math.max(at.scale * 0.9, 0.0005) },
        { duration: still ? 0 : 700 }
      );
  }, [focusId, placed]);

  return { containerRef, hovered };
}
