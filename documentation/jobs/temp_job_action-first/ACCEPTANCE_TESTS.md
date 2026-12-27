# Acceptance tests (parked)

Written before the build; all three fail on main cd41929 as intended, so pre-commit refuses them as test files. At build start, restore them with the command below, then delete this file.

```bash
sed -n "/^\`\`\`diff$/,/^\`\`\`$/p" documentation/jobs/temp_job_action-first/ACCEPTANCE_TESTS.md | sed "1d;\$d" | git apply
```

```diff
diff --git a/src/pages/goal-tree/GoalNodePage.test.tsx b/src/pages/goal-tree/GoalNodePage.test.tsx
new file mode 100644
index 0000000..20bb693
--- /dev/null
+++ b/src/pages/goal-tree/GoalNodePage.test.tsx
@@ -0,0 +1,58 @@
+import type { ReactNode } from "react";
+import { describe, it, expect, vi } from "vitest";
+import { screen } from "@testing-library/react";
+import { renderWithProviders } from "tests/test-utils";
+import { GoalNodePage } from "./GoalNodePage";
+import { fetchGoalNode } from "@/features/goal-tree/services/goalTreeApiService";
+
+vi.mock("@/shared/context/AuthContext", async () => {
+  const { createDefaultAuthContextValue } = await import("tests/test-utils");
+  return { useAuthContext: () => createDefaultAuthContextValue() };
+});
+
+// The stage needs a real canvas; only the card it hosts is under test here.
+vi.mock("@/features/task-explorer/components/TaskZoomView", () => ({
+  TaskZoomView: ({ renderCard }: { renderCard: (id: string) => ReactNode }) => renderCard("n1"),
+}));
+
+vi.mock("@/features/goal-tree/services/goalTreeApiService", async (importOriginal) => ({
+  ...(await importOriginal<typeof import("@/features/goal-tree/services/goalTreeApiService")>()),
+  fetchGoalNode: vi.fn(),
+}));
+
+describe("GoalNodePage", () => {
+  it("should lead with the title and the text to send and fold the rest when the step is human", async () => {
+    vi.mocked(fetchGoalNode).mockResolvedValue({
+      node: {
+        id: "n1",
+        title: "Email the clerk",
+        status: "proposed",
+        visibility: "public",
+        leaf_type: "human",
+        leaf_who: "The council clerk",
+        leaf_what: "Dear clerk, when does the panel start?",
+        leaf_how: "By email",
+        leaf_follow_up: "Handle the reply",
+        labels: ["democracy"],
+        requirements: [],
+        links: [],
+        duration_minutes: null,
+      },
+      ancestors: [],
+      children: [],
+      events: [],
+      relations: [],
+      estimate: null,
+    } as never);
+
+    renderWithProviders(<GoalNodePage />);
+
+    expect(await screen.findByRole("heading", { name: "Email the clerk" })).toBeVisible();
+    expect(screen.getByText(/when does the panel start/)).toBeVisible();
+    const folded = ["The council clerk", "By email", "Handle the reply", "democracy", "Proposed"];
+    for (const text of folded) expect(screen.getByText(text)).not.toBeVisible();
+
+    screen.getByText("More about this task").click();
+    for (const text of folded) expect(screen.getByText(text)).toBeVisible();
+  });
+});
diff --git a/src/pages/goal-tree/MyTasksPage.test.tsx b/src/pages/goal-tree/MyTasksPage.test.tsx
new file mode 100644
index 0000000..0d23a2f
--- /dev/null
+++ b/src/pages/goal-tree/MyTasksPage.test.tsx
@@ -0,0 +1,81 @@
+import { describe, it, expect, vi } from "vitest";
+import { screen } from "@testing-library/react";
+import { renderWithProviders } from "tests/test-utils";
+import { MyTasksPage } from "./MyTasksPage";
+import { fetchMyTasks } from "@/features/goal-tree/services/goalTreeApiService";
+import type { GoalMyStep } from "@/features/goal-tree/types/goalTree.types";
+
+vi.mock("@/shared/context/AuthContext", async () => {
+  const { createDefaultAuthContextValue } = await import("tests/test-utils");
+  return {
+    useAuthContext: () => ({ ...createDefaultAuthContextValue(), user: { id: "u1" } }),
+  };
+});
+
+vi.mock("@/features/goal-tree/services/goalTreeApiService", async (importOriginal) => ({
+  ...(await importOriginal<typeof import("@/features/goal-tree/services/goalTreeApiService")>()),
+  fetchMyTasks: vi.fn(),
+}));
+
+const step = (id: string, overrides: Partial<GoalMyStep> = {}): GoalMyStep =>
+  ({
+    id,
+    title: id,
+    status: "proposed",
+    leaf_type: "human",
+    leaf_who: "The council clerk",
+    leaf_how: "By email",
+    claimed_by: null,
+    child_count: 0,
+    idle_days: 5,
+    blocks_open: 1,
+    requirements: [],
+    duration_minutes: 15,
+    goal_id: "g1",
+    goal_title: "Goal one",
+    goal_visibility: "public",
+    claimed_by_me: false,
+    blocked: false,
+    waits_for: [],
+    ...overrides,
+  }) as GoalMyStep;
+
+const renderSteps = (steps: GoalMyStep[]) => {
+  vi.mocked(fetchMyTasks).mockResolvedValue({ private_goals: [], claimed: [], steps });
+  renderWithProviders(<MyTasksPage />);
+};
+
+describe("MyTasksPage", () => {
+  it("should show only the person's ready steps as short lines when other steps are blocked or for an agent", async () => {
+    renderSteps([
+      step("Blocked step", {
+        blocked: true,
+        waits_for: [{ id: "x", title: "The clerk's reply" }],
+      }),
+      step("Agent step", { leaf_type: "agent" }),
+      step("Email the clerk"),
+    ]);
+
+    const mine = await screen.findByText("Email the clerk");
+    expect(mine).toBeVisible();
+    expect(screen.getByText("Agent step")).not.toBeVisible();
+    expect(screen.getByText("Blocked step")).not.toBeVisible();
+    expect(screen.getByText("1 waiting")).toBeVisible();
+    expect(mine.closest("a")).not.toHaveTextContent(/council clerk|by email|idle|minutes/i);
+
+    screen.getByText("1 for your agent").click();
+    expect(screen.getByText("Agent step")).toBeVisible();
+    expect(screen.getByText("Blocked step")).not.toBeVisible();
+
+    screen.getByText("1 waiting").click();
+    expect(screen.getByText("Blocked step")).toBeVisible();
+    expect(screen.getByText(/The clerk's reply/)).toBeVisible();
+  });
+
+  it("should say nothing is ready and keep the fold when every step is blocked", async () => {
+    renderSteps([step("Blocked step", { blocked: true })]);
+
+    expect(await screen.findByText(/nothing to do right now/i)).toBeVisible();
+    expect(screen.getByText("1 waiting")).toBeVisible();
+  });
+});
```
