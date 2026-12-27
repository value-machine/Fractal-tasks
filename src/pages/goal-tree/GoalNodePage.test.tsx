import { beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { QueryClient } from "@tanstack/react-query";
import { Route, Routes } from "react-router-dom";
import { renderWithProviders } from "tests/test-utils";
import { GoalNodePage } from "./GoalNodePage";
import { GoalTreeShell } from "@/features/goal-tree/components/GoalTreeNav";
import { GOAL_ROLE_COPY } from "@/features/goal-tree/types/goalTreeLabels";
import { goalTreeKeys } from "@/features/goal-tree/hooks/useGoalTreeQueries";
import { fetchGoalNode } from "@/features/goal-tree/services/goalTreeApiService";

vi.mock("@/shared/context/AuthContext", async () => {
  const { createDefaultAuthContextValue } = await import("tests/test-utils");
  return { useAuthContext: () => createDefaultAuthContextValue() };
});

// The zoom stage measures and draws on a canvas, which jsdom lacks; only its card matters here.
vi.mock("@/features/task-explorer/components/TaskZoomView", () => ({
  TaskZoomView: ({
    focusId,
    back,
    renderCard,
  }: {
    focusId: string;
    back: { to: string; label: string };
    renderCard: (id: string) => ReactNode;
  }) => (
    <>
      <a href={back.to}>{back.label}</a>
      {renderCard(focusId)}
    </>
  ),
}));

vi.mock("@/features/goal-tree/services/goalTreeApiService", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/features/goal-tree/services/goalTreeApiService")>()),
  fetchGoalNode: vi.fn(),
}));

const taskOf = (status: string) => ({
  id: "n1",
  title: "Call the council",
  status,
  visibility: "public",
  leaf_type: null,
  labels: [],
  requirements: [],
  links: [],
});

const showTask = async (status: string, fields: object = {}) => {
  vi.mocked(fetchGoalNode).mockResolvedValue({
    node: { ...taskOf(status), ...fields },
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

  it("should lead with the text to send and fold the rest when the step is for a person", async () => {
    await showTask("proposed", {
      leaf_type: "human",
      leaf_who: "The council clerk",
      leaf_what: "Dear clerk, when does the panel start?",
      leaf_how: "By email",
      leaf_follow_up: "Handle the reply",
      labels: ["democracy"],
    });

    expect(screen.getByText(/when does the panel start/)).toBeVisible();
    expect(screen.getByRole("link", { name: "Open in Claude" })).toBeVisible();
    const folded = ["The council clerk", "By email", "Handle the reply", "democracy", "Proposed"];
    for (const text of folded) expect(screen.getByText(text)).not.toBeVisible();

    await userEvent.click(screen.getByText("More about this task"));
    for (const text of folded) expect(screen.getByText(text)).toBeVisible();
  });

  it("should show the clicked task and its button when its details are still loading", () => {
    vi.mocked(fetchGoalNode).mockReturnValue(new Promise(() => {}));
    const queryClient = new QueryClient();
    queryClient.setQueryData(goalTreeKeys.roleView("executor"), [taskOf("reviewed")]);
    renderWithProviders(
      <Routes>
        <Route path="/nodes/:id" element={<GoalNodePage />} />
      </Routes>,
      { initialEntries: ["/nodes/n1"], queryClient }
    );
    expect(screen.getByRole("heading", { name: "Call the council" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open in Claude" })).toBeInTheDocument();
    expect(screen.getByText("Loading the rest…")).toBeInTheDocument();
  });

  it.each([
    ["/", "all goals"],
    ["/views/executor", GOAL_ROLE_COPY.executor.title],
    ["/search?q=council", "search results"],
  ])("should lead back to the list when the person came from %s", async (list, label) => {
    renderWithProviders(<GoalTreeShell>list</GoalTreeShell>, { initialEntries: [list] });
    cleanup();
    await showTask("reviewed");
    expect(screen.getByRole("link", { name: label })).toHaveAttribute("href", list);
  });
});
