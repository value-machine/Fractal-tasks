import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { createDefaultAuthContextValue } from "tests/test-utils";
import { useAuthContext } from "@/shared/context/AuthContext";
import { QueryProvider } from "./QueryProvider";

vi.mock("@/shared/context/AuthContext", () => ({ useAuthContext: vi.fn() }));

const signedInAs = (id: string | null, loading = false) =>
  vi
    .mocked(useAuthContext)
    .mockReturnValue(
      createDefaultAuthContextValue({ user: id ? ({ id } as never) : null, loading })
    );

/** Renders the provider; `show` re-renders it for another auth state and returns the cache in use. */
const openProvider = () => {
  let current: QueryClient | undefined;
  const Probe = () => {
    current = useQueryClient();
    return <input aria-label="draft" />;
  };
  const tree = () => (
    <QueryProvider>
      <Probe />
    </QueryProvider>
  );
  const { rerender } = render(tree());
  const cache = (): QueryClient => current!;
  return {
    cache,
    show: (id: string | null, loading = false) => {
      signedInAs(id, loading);
      rerender(tree());
      return cache();
    },
  };
};

const KEY = ["rows"];

describe("QueryProvider", () => {
  it("should keep the cache and the views when auth first answers", () => {
    signedInAs(null, true);
    const { cache, show } = openProvider();
    const first = cache();
    const draft = screen.getByLabelText("draft");

    expect(show("ada")).toBe(first);
    expect(screen.getByLabelText("draft")).toBe(draft);
  });

  it.each([["bob"], [null]])(
    "should empty the old cache and start a new one when the person becomes %s",
    async (next) => {
      signedInAs("ada");
      const { cache, show } = openProvider();
      const old = cache();
      old.setQueryData(KEY, ["private"]);
      let answer: (rows: string[]) => void = () => {};
      void old
        .fetchQuery({
          queryKey: ["in-flight"],
          queryFn: () => new Promise<string[]>((resolve) => (answer = resolve)),
        })
        .catch(() => undefined);
      const draft = screen.getByLabelText("draft");

      const fresh = show(next);
      answer(["private"]);
      await Promise.resolve();

      expect(fresh).not.toBe(old);
      expect(fresh.getQueryCache().getAll()).toEqual([]);
      expect(old.getQueryCache().getAll()).toEqual([]);
      expect(screen.getByLabelText("draft")).not.toBe(draft);
    }
  );

  it("should not keep a late mutation's result when its person is gone", async () => {
    signedInAs("ada");
    const { cache, show } = openProvider();
    const old = cache();
    show(null);

    old.setQueryData(KEY, ["private"]);
    await waitFor(() => expect(old.getQueryCache().getAll()).toEqual([]));
  });

  it("should start a new cache when someone signs in after nobody was", () => {
    signedInAs(null);
    const { cache, show } = openProvider();
    const old = cache();
    expect(show("ada")).not.toBe(old);
  });

  it("should keep the cache when the same person's auth state is only loading again", () => {
    signedInAs("ada");
    const { cache, show } = openProvider();
    const first = cache();
    expect(show("ada", true)).toBe(first);
    expect(show("ada")).toBe(first);
  });
});
