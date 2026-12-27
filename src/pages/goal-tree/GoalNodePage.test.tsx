import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { Route, Routes } from "react-router-dom";
import { renderWithProviders } from "tests/test-utils";
import { GoalNodePage } from "./GoalNodePage";
import { fetchGoalNode } from "@/features/goal-tree/services/goalTreeApiService";

vi.mock("@/shared/context/AuthContext", async () => {
  const { createDefaultAuthContextValue } = await import("tests/test-utils");
  return { useAuthContext: () => createDefaultAuthContextValue() };
});

// The zoom stage measures and draws on a canvas, which jsdom lacks; only its card matters here.
vi.mock("@/features/task-explorer/components/TaskZoomView", () => ({
  TaskZoomView: ({
    focusId,
    renderCard,
  }: {
    focusId: string;
    renderCard: (id: string) => ReactNode;
  }) => renderCard(focusId),
}));

vi.mock("@/features/goal-tree/services/goalTreeApiService", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/features/goal-tree/services/goalTreeApiService")>()),
  fetchGoalNode: vi.fn(),
}));

const showTask = async (status: string) => {
  vi.mocked(fetchGoalNode).mockResolvedValue({
    node: {
      id: "n1",
      title: "Call the council",
      status,
      visibility: "public",
      leaf_type: null,
      labels: [],
      requirements: [],
      links: [],
    },
    ancestors: [],
    children: [],
    events: [],
    relations: [],
    estimate: null,
  } as never);
  renderWithProviders(
    <Routes>
      <Route path="/nodes/:id" element={<GoalNodePage />} />
    </Routes>,
    { initialEntries: ["/nodes/n1"] }
  );
  await screen.findByRole("heading", { name: "Call the council" });
};

describe("GoalNodePage", () => {
  beforeEach(() => window.localStorage.clear());

  it("should offer the task to the person's agent when it is open", async () => {
    await showTask("reviewed");
    const href = screen.getByRole("link", { name: "Open in Claude" }).getAttribute("href") ?? "";
    expect(new URL(href).searchParams.get("q")).toContain("Task id: n1");
  });

  it.each(["done", "overtaken"])("should offer nothing when the task is %s", async (status) => {
    await showTask(status);
    expect(screen.queryByRole("link", { name: /open in/i })).not.toBeInTheDocument();
  });
});
