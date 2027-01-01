import { useCallback } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  fetchMyTasks,
  fetchGoalNode,
  fetchGoalRoleView,
  fetchGoalRoots,
  searchGoals,
} from "@/features/goal-tree/services/goalTreeApiService";
import { knownGoalDetail } from "@/features/goal-tree/services/knownGoal";
import type { GoalRole, GoalWorkFilters } from "@/features/goal-tree/types/goalTree.types";

/** Hierarchical query keys: [resource, subResource, ...params]. */
export const goalTreeKeys = {
  all: ["goal-tree"] as const,
  roots: () => [...goalTreeKeys.all, "roots"] as const,
  node: (id: string) => [...goalTreeKeys.all, "node", id] as const,
  search: (query: string) => [...goalTreeKeys.all, "search", query] as const,
  myTasks: (userId: string) => [...goalTreeKeys.all, "my-tasks", userId] as const,
  roleView: (role: GoalRole, filters: GoalWorkFilters = {}) =>
    [...goalTreeKeys.all, "role-view", role, filters] as const,
};

/** Read-only data: agents change it elsewhere, so refetch on focus and keep staleness short. */
const GOAL_TREE_STALE_MS = 15_000;

export const useGoalRoots = () =>
  useQuery({
    queryKey: goalTreeKeys.roots(),
    queryFn: fetchGoalRoots,
    staleTime: GOAL_TREE_STALE_MS,
  });

/**
 * One task. Until its own answer is in, it shows what a loaded list or parent already says about
 * it (`isPlaceholderData`), so a click never waits for the network to see the title and action.
 * `userId` limits it to this person's own list; `QueryProvider` already keeps one cache per person.
 */
export const useGoalNode = (id: string, userId: string | null) => {
  const queryClient = useQueryClient();
  const placeholderData = useCallback(() => {
    const own = goalTreeKeys.myTasks(userId ?? "");
    const loaded = queryClient.getQueryCache().findAll({
      queryKey: goalTreeKeys.all,
      predicate: ({ queryKey }) => queryKey[1] !== own[1] || queryKey[2] === own[2],
    });
    const freshestFirst = loaded.sort((a, b) => b.state.dataUpdatedAt - a.state.dataUpdatedAt);
    return knownGoalDetail(
      freshestFirst.map((query) => query.state.data),
      id
    );
  }, [queryClient, id, userId]);
  return useQuery({
    queryKey: goalTreeKeys.node(id),
    queryFn: () => fetchGoalNode(id),
    placeholderData,
    staleTime: GOAL_TREE_STALE_MS,
  });
};

export const useGoalSearch = (query: string) =>
  useQuery({
    queryKey: goalTreeKeys.search(query),
    queryFn: () => searchGoals(query),
    enabled: query.length > 0,
    placeholderData: keepPreviousData,
    staleTime: GOAL_TREE_STALE_MS,
  });

/** Work for a role, narrowed by what it takes; keeps the last list while a new filter loads. */
export const useGoalRoleView = (role: GoalRole, filters: GoalWorkFilters = {}) =>
  useQuery({
    queryKey: goalTreeKeys.roleView(role, filters),
    queryFn: () => fetchGoalRoleView(role, filters),
    placeholderData: keepPreviousData,
    staleTime: GOAL_TREE_STALE_MS,
  });

/** The signed-in person's own list; waits until someone is signed in. */
export const useMyTasks = (userId: string | null) =>
  useQuery({
    queryKey: goalTreeKeys.myTasks(userId ?? ""),
    queryFn: fetchMyTasks,
    enabled: Boolean(userId),
    staleTime: GOAL_TREE_STALE_MS,
  });
