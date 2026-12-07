import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { useZoomNetwork } from "@/features/task-explorer/hooks/useZoomNetwork";
import { ZoomStage } from "@/features/task-explorer/services/zoomStage";
import type {
  ExplorerNetwork,
  ExplorerTask,
} from "@/features/task-explorer/types/taskExplorer.types";

export interface ZoomStageControls {
  zoomIn: () => void;
  zoomOut: () => void;
  backToFocus: () => void;
  showWhole: () => void;
}

export interface UseZoomStage {
  refs: {
    stage: RefObject<HTMLDivElement | null>;
    ground: RefObject<HTMLDivElement | null>;
    canvas: RefObject<HTMLCanvasElement | null>;
    cards: RefObject<HTMLDivElement | null>;
  };
  /** Tasks shown as full cards and as title cards; everything else is canvas. */
  cards: { full: string[]; title: string[] };
  tasks: Map<string, ExplorerTask>;
  root: ExplorerTask | undefined;
  mine: Set<string>;
  hover: { task: ExplorerTask; x: number; y: number } | null;
  failed: boolean;
  controls: ZoomStageControls;
  /** Ref callback: the stage positions each card element itself, every frame. */
  register: (id: string) => (el: HTMLElement | null) => void;
}

const EMPTY_NETWORK: ExplorerNetwork = { tasks: new Map(), stubs: new Map(), edges: [] };

const hoverOf = (
  hover: { id: string; x: number; y: number } | null,
  tasks: Map<string, ExplorerTask>
): UseZoomStage["hover"] => {
  const task = hover && tasks.get(hover.id);
  return hover && task ? { task, x: hover.x, y: hover.y } : null;
};

/**
 * Runs the zoom stage for one focused task: loads the tree around it, hands it to the stage
 * engine (camera, canvas, input) and reports which tasks need DOM cards.
 */
export const useZoomStage = (options: {
  focusId: string;
  mineIds: string[];
  onFocus: (id: string, replace: boolean) => void;
}): UseZoomStage => {
  const { focusId, mineIds, onFocus } = options;
  const refs = {
    stage: useRef<HTMLDivElement>(null),
    ground: useRef<HTMLDivElement>(null),
    canvas: useRef<HTMLCanvasElement>(null),
    cards: useRef<HTMLDivElement>(null),
  };
  const engine = useRef<ZoomStage | null>(null);
  const zoom = useZoomNetwork(focusId);
  const [cards, setCards] = useState({ full: [focusId], title: [] as string[] });
  const [hover, setHover] = useState<{ id: string; x: number; y: number } | null>(null);
  const latest = useRef({ onFocus, requestWindows: zoom.requestWindows });
  useEffect(() => {
    latest.current = { onFocus, requestWindows: zoom.requestWindows };
  });

  useEffect(() => {
    const [stage, ground, canvas, cardsEl] = [
      refs.stage.current,
      refs.ground.current,
      refs.canvas.current,
      refs.cards.current,
    ];
    if (!stage || !ground || !canvas || !cardsEl) return;
    const created = new ZoomStage(
      { stage, ground, canvas, cards: cardsEl },
      {
        onCards: (full, title) => setCards({ full, title }),
        onFocus: (id, replace) => latest.current.onFocus(id, replace),
        onWindows: (ids) => latest.current.requestWindows(ids),
        onHover: setHover,
      }
    );
    engine.current = created;
    return () => {
      created.destroy();
      engine.current = null;
    };
    // The refs are stable; the engine lives as long as the view.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const mine = useMemo(() => new Set(mineIds), [mineIds]);
  const { network, placed, loaded } = zoom;
  useEffect(() => {
    engine.current?.setScene({
      network: network ?? EMPTY_NETWORK,
      placed,
      loaded,
      focusId,
      mine,
    });
  }, [network, placed, loaded, focusId, mine]);

  const tasks = network?.tasks ?? EMPTY_NETWORK.tasks;
  const controls = useMemo<ZoomStageControls>(
    () => ({
      zoomIn: () => engine.current?.zoomStep(1),
      zoomOut: () => engine.current?.zoomStep(-1),
      backToFocus: () => engine.current?.backToFocus(),
      showWhole: () => engine.current?.showWhole(),
    }),
    []
  );

  return {
    refs,
    cards,
    tasks,
    root: zoom.rootId ? tasks.get(zoom.rootId) : undefined,
    mine,
    hover: hoverOf(hover, tasks),
    failed: !!zoom.error && !network,
    controls,
    register: (id) => (el) => engine.current?.registerCard(id, el),
  };
};
