import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders } from "tests/test-utils";
import { MyTasksPage } from "./MyTasksPage";
import { fetchMyTasks } from "@/features/goal-tree/services/goalTreeApiService";

vi.mock("@/shared/context/AuthContext", async () => {
  const { createDefaultAuthContextValue } = await import("tests/test-utils");
  return { useAuthContext: () => createDefaultAuthContextValue({ user: { id: "u1" } as never }) };
});

vi.mock("@/features/goal-tree/services/goalTreeApiService", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/features/goal-tree/services/goalTreeApiService")>()),
  fetchMyTasks: vi.fn(),
}));

const step = (id: string, title: string, visibility: "public" | "private") => ({
  id,
  title,
  visibility,
  status: "reviewed",
  leaf_type: "agent",
  labels: [],
  requirements: [],
  child_count: 0,
  idle_days: 0,
  blocks_open: 0,
  claimed_by: null,
  claimed_by_me: false,
  blocked: false,
  waits_for: [],
  goal_id: `goal-${visibility}`,
  goal_title: `A ${visibility} goal`,
  goal_visibility: visibility,
});

const promptOf = (link: HTMLElement): string =>
  new URL(link.getAttribute("href") ?? "").searchParams.get("q") ?? "";

describe("MyTasksPage", () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.mocked(fetchMyTasks).mockResolvedValue({
      private_goals: [],
      claimed: [],
      steps: [
        step("s1", "Plant a tree & water it", "public"),
        step("s2", "Secret plan", "private"),
      ],
    } as never);
  });

  it("should open Claude with a prompt about the task when a row's button is used", async () => {
    renderWithProviders(<MyTasksPage />);

    const link = await screen.findByRole("link", { name: /open in claude: plant a tree/i });
    expect(link.getAttribute("href")).toMatch(/^https:\/\/claude\.ai\/new\?q=/);
    expect(promptOf(link)).toContain("Plant a tree & water it");
    expect(promptOf(link)).toContain("Task id: s1");
  });

  it("should keep the title out of the link when the task is private", async () => {
    renderWithProviders(<MyTasksPage />);

    const link = await screen.findByRole("link", { name: /open in claude: secret plan/i });
    expect(decodeURIComponent(link.getAttribute("href") ?? "")).not.toContain("Secret plan");
    expect(promptOf(link)).toContain("Task id: s2");
  });

  it("should switch every button and remember it when another platform is chosen", async () => {
    const user = userEvent.setup();
    const { unmount } = renderWithProviders(<MyTasksPage />);

    await user.click(await screen.findByRole("button", { name: "Agent options" }));
    await user.click(screen.getByRole("menuitemradio", { name: "Use ChatGPT" }));
    expect(screen.getAllByRole("link", { name: /open in chatgpt/i })).toHaveLength(3);

    const [first] = screen.getAllByRole("link", { name: /open in chatgpt/i });
    expect(first.getAttribute("href")).toMatch(/^https:\/\/chatgpt\.com\/\?q=/);

    unmount();
    renderWithProviders(<MyTasksPage />);
    expect(await screen.findAllByRole("link", { name: /open in chatgpt/i })).toHaveLength(3);
  });

  it("should copy the prompt when Copy prompt is chosen", async () => {
    const user = userEvent.setup();
    renderWithProviders(<MyTasksPage />);

    await user.click(await screen.findByRole("button", { name: "Agent options" }));
    await user.click(screen.getByRole("menuitem", { name: "Copy prompt" }));
    expect(await screen.findByText("Prompt copied")).toBeInTheDocument();
    expect(await navigator.clipboard.readText()).toContain("my_tasks");
  });

  it("should show only the person's ready steps, as titles, when others are blocked or for an agent", async () => {
    const human = { leaf_type: "human", leaf_who: "The council clerk", idle_days: 9 };
    vi.mocked(fetchMyTasks).mockResolvedValue({
      private_goals: [],
      claimed: [],
      steps: [
        {
          ...step("s1", "Blocked step", "public"),
          ...human,
          blocked: true,
          waits_for: [{ id: "x", title: "The clerk's reply" }],
        },
        step("s2", "Agent step", "public"),
        { ...step("s3", "Email the clerk", "public"), ...human },
      ],
    } as never);
    renderWithProviders(<MyTasksPage />);

    const mine = await screen.findByRole("link", { name: "Email the clerk" });
    expect(mine).toBeVisible();
    expect(screen.getByRole("link", { name: "Open in Claude" })).toBeVisible();
    expect(screen.getByText("Agent step")).not.toBeVisible();
    expect(screen.getByText("Blocked step")).not.toBeVisible();

    await userEvent.click(screen.getByText("1 for your agent"));
    expect(screen.getByText("Agent step")).toBeVisible();
    expect(screen.getByText("Blocked step")).not.toBeVisible();

    await userEvent.click(screen.getByText("1 waiting"));
    expect(screen.getByText("Blocked step")).toBeVisible();
    expect(screen.getByText(/The clerk's reply/)).toBeVisible();
  });

  it("should say there is nothing to do and keep the count when no step is the person's", async () => {
    renderWithProviders(<MyTasksPage />);

    expect(await screen.findByText("Nothing for you to do right now.")).toBeVisible();
    expect(screen.getByText("2 for your agent")).toBeVisible();
  });
});
