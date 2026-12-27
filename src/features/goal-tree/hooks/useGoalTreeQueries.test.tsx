import { beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { createQueryClientWrapper } from "tests/test-utils";
import { goalTreeKeys, useGoalNode } from "@/features/goal-tree/hooks/useGoalTreeQueries";
import { fetchGoalNode } from "@/features/goal-tree/services/goalTreeApiService";

vi.mock("@/features/goal-tree/services/goalTreeApiService", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/features/goal-tree/services/goalTreeApiService")>()),
  fetchGoalNode: vi.fn(),
}));

const step = { id: "s1", title: "Call the venue", next_action: "Ask for a date" };

describe("useGoalNode", () => {
  beforeEach(() => {
    vi.mocked(fetchGoalNode).mockReset();
  });

  it("should show the list row's title and action when the task is still loading", async () => {
    let answer: (detail: unknown) => void = () => {};
    vi.mocked(fetchGoalNode).mockReturnValue(
      new Promise((resolve) => {
        answer = resolve as typeof answer;
      })
    );
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    queryClient.setQueryData(goalTreeKeys.myTasks("u1"), {
      private_goals: [],
      claimed: [],
      steps: [step],
    });

    const { result } = renderHook(() => useGoalNode("s1", "u1"), {
      wrapper: createQueryClientWrapper({ queryClient }),
    });

    expect(result.current.data?.node).toMatchObject(step);
    expect(result.current.isPlaceholderData).toBe(true);

    answer({ node: { ...step, title: "Call the venue today" } });
    await waitFor(() => expect(result.current.isPlaceholderData).toBe(false));
    expect(result.current.data?.node.title).toBe("Call the venue today");
  });

  it.each([["u2"], [null]])(
    "should not show another person's own step when the viewer is %s",
    (viewer) => {
      vi.mocked(fetchGoalNode).mockReturnValue(new Promise(() => {}));
      const queryClient = new QueryClient();
      queryClient.setQueryData(goalTreeKeys.myTasks("u1"), { steps: [step] });
      const { result } = renderHook(() => useGoalNode("s1", viewer), {
        wrapper: createQueryClientWrapper({ queryClient }),
      });
      expect(result.current.data).toBeUndefined();
    }
  );
});
