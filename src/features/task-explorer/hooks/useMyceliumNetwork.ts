import { useEffect, useMemo, useState } from "react";
import { useTaskNeighbourhoods } from "@/features/task-explorer/hooks/useTaskNeighbourhood";
import {
  chooseFrame,
  mergeNeighbourhoods,
  placeNetwork,
} from "@/features/task-explorer/services/explorerNetwork";
import {
  MYCELIUM_MAX_WINDOWS,
  type TaskNeighbourhood,
} from "@/features/task-explorer/types/taskExplorer.types";

/**
 * The part of the tree the mycelium has opened around `focusId`. Each task you open adds its
 * window; the oldest window closes past MYCELIUM_MAX_WINDOWS, so a session can wander a tree
 * of any size while the browser holds a bounded part of it.
 */
export function useMyceliumNetwork(focusId: string) {
  const [opened, setOpened] = useState<string[]>([focusId]);
  useEffect(() => {
    setOpened((list) =>
      [...list.filter((id) => id !== focusId), focusId].slice(-MYCELIUM_MAX_WINDOWS)
    );
  }, [focusId]);

  const queries = useTaskNeighbourhoods(opened);
  const windows = queries.map((q) => q.data).filter((d): d is TaskNeighbourhood => !!d);
  const dataKey = queries.map((q) => q.dataUpdatedAt).join(",");
  const network = useMemo(
    () => mergeNeighbourhoods(windows),
    // windows is rebuilt each render; the update times say when it really changed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dataKey]
  );

  // The frame moves only when the focus leaves it (chooseFrame); kept as derived state.
  const [frame, setFrame] = useState<string | null>(null);
  const frameId = network.tasks.has(focusId) ? chooseFrame(network, focusId, frame) : frame;
  if (frameId !== frame) setFrame(frameId);
  const placed = useMemo(
    () => (frameId ? placeNetwork(network, frameId) : new Map()),
    [network, frameId]
  );

  const focusQuery = queries[queries.length - 1];
  return {
    network,
    placed,
    frameId,
    isLoading: !network.tasks.has(focusId) && !!focusQuery?.isLoading,
    error: focusQuery?.error ?? null,
  };
}
