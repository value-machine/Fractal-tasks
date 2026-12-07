import { useCallback, useMemo, useState } from "react";
import { useTaskNeighbourhoods } from "@/features/task-explorer/hooks/useTaskNeighbourhood";
import {
  loadedChildCounts,
  mergeNeighbourhoods,
  placeNetwork,
  rootOf,
} from "@/features/task-explorer/services/explorerNetwork";
import {
  ZOOM_MAX_WINDOWS,
  type ExplorerNetwork,
  type ExplorerPlacement,
  type TaskNeighbourhood,
} from "@/features/task-explorer/types/taskExplorer.types";

export interface ZoomNetwork {
  network: ExplorerNetwork | null;
  placed: Map<string, ExplorerPlacement>;
  loaded: Map<string, number>;
  rootId: string | null;
  error: Error | null;
  /** Open more windows (data LOD: tasks drawn large enough to show their parts). */
  requestWindows: (ids: string[]) => void;
}

const NO_PLACES = new Map<string, ExplorerPlacement>();
const NO_COUNTS = new Map<string, number>();

/** Keeps the newest ids within the cap, never dropping the ones the view stands on. */
const capWindows = (ids: string[], keep: string[]): string[] => {
  if (ids.length <= ZOOM_MAX_WINDOWS) return ids;
  const kept = new Set(keep);
  const drop = ids.length - ZOOM_MAX_WINDOWS;
  let dropped = 0;
  return ids.filter((id) => kept.has(id) || dropped++ >= drop);
};

/**
 * The part of a tree the zoom view has loaded: the focus's window, the root's, and the windows
 * of tasks the camera came close to. Each window is bounded server-side, so no read grows with
 * the tree, and the placement is the same however much is loaded.
 */
export const useZoomNetwork = (focusId: string): ZoomNetwork => {
  const [requested, setRequested] = useState<string[]>([]);
  const focusQuery = useTaskNeighbourhoods([focusId]);
  const focusWindow = focusQuery[0]?.data;
  const rootGuess = focusWindow ? rootOf(mergeNeighbourhoods([focusWindow]), focusId) : null;
  const ids = useMemo(() => {
    const base = [focusId, ...(rootGuess && rootGuess !== focusId ? [rootGuess] : [])];
    return capWindows([...new Set([...base, ...requested])], base);
  }, [focusId, rootGuess, requested]);
  const queries = useTaskNeighbourhoods(ids);
  const stamp = queries.map((q) => q.dataUpdatedAt).join(",");
  const error = queries.find((q) => q.error)?.error ?? null;

  const built = useMemo(() => {
    const windows = queries.map((q) => q.data).filter((d): d is TaskNeighbourhood => !!d);
    if (!windows.length) return null;
    const network = mergeNeighbourhoods(windows);
    const rootId = rootOf(network, focusId);
    return {
      network,
      rootId,
      placed: placeNetwork(network, rootId),
      loaded: loadedChildCounts(network),
    };
    // The windows change only when a query's data does; `stamp` tracks exactly that.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stamp, focusId]);

  const requestWindows = useCallback((next: string[]) => {
    if (!next.length) return;
    setRequested((was) => {
      const fresh = next.filter((id) => !was.includes(id));
      return fresh.length ? [...was, ...fresh] : was;
    });
  }, []);

  const empty = { network: null, placed: NO_PLACES, loaded: NO_COUNTS, rootId: null };
  return { ...(built ?? empty), error: error as Error | null, requestWindows };
};
