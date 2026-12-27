import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderHook } from "@testing-library/react";
import { createDefaultAuthContextValue } from "tests/test-utils";

const auth = vi.hoisted(() => ({ user: null as { id: string } | null }));
vi.mock("@/shared/context/AuthContext", () => ({
  useAuthContext: () => ({ ...createDefaultAuthContextValue(), user: auth.user }),
}));

/** A fresh page load: nothing has shown a list yet. */
const freshLoad = async () => {
  vi.resetModules();
  const { rememberList } = await import("@/features/goal-tree/services/lastList");
  const { useLastList } = await import("@/features/goal-tree/hooks/useLastList");
  return { rememberList, back: () => renderHook(() => useLastList()).result.current };
};

describe("useLastList", () => {
  beforeEach(() => {
    auth.user = null;
  });

  it("should lead to all goals when a task was opened directly", async () => {
    const { back } = await freshLoad();
    expect(back()).toEqual({ to: "/", label: "all goals" });
  });

  it("should keep the list when a page that is not a list follows it", async () => {
    auth.user = { id: "u1" };
    const { rememberList, back } = await freshLoad();
    rememberList("/me", "");
    rememberList("/nodes/n1/graph", "");
    expect(back()).toEqual({ to: "/me", label: "My tasks" });
  });

  it("should lead to all goals when the person signed out after My tasks", async () => {
    const { rememberList, back } = await freshLoad();
    rememberList("/me", "");
    expect(back().to).toBe("/");
  });
});
