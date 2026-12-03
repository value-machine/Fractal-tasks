import { useQueries, useQuery } from "@tanstack/react-query";
import { fetchTaskNeighbourhood } from "@/features/task-explorer/services/taskExplorerApiService";

export const taskExplorerKeys = {
  all: ["task-explorer"] as const,
  neighbourhood: (id: string) => [...taskExplorerKeys.all, "neighbourhood", id] as const,
};

/** Read-only, changed by agents elsewhere: short staleness, like the goal pages. */
const NEIGHBOURHOOD_STALE_MS = 15_000;

const neighbourhoodQuery = (id: string) => ({
  queryKey: taskExplorerKeys.neighbourhood(id),
  queryFn: () => fetchTaskNeighbourhood(id),
  staleTime: NEIGHBOURHOOD_STALE_MS,
});

/** The window around one task; waits while `id` is still empty. */
export const useTaskNeighbourhood = (id: string) =>
  useQuery({ ...neighbourhoodQuery(id), enabled: id !== "" });

/** Several windows at once (the mycelium's opened tasks), sharing the cache with the dive. */
export const useTaskNeighbourhoods = (ids: string[]) =>
  useQueries({ queries: ids.map(neighbourhoodQuery) });
