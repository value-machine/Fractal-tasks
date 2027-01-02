import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { GoalMyStep, GoalNodeWithChildren } from "@/features/goal-tree/types/goalTree.types";
import type { TaskZoomViewProps } from "@/features/task-explorer/components/TaskZoomView";

/**
 * What stays on screen when the signed-in person changes. The app and the Supabase client are the
 * real ones, so sessions end the way they do in a browser; only the network is replaced.
 */
const SESSION_KEY = "sb-session-test-auth-token";
const PRIVATE_TITLE = "Ada's secret plan";

vi.hoisted(() => {
  vi.stubEnv("VITE_SUPABASE_URL", "https://session-test.supabase.co");
  vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "public-key");
});

// The stage draws on a canvas, which jsdom lacks; the task's own card is the real one.
vi.mock("@/features/task-explorer/components/TaskZoomView", () => ({
  TaskZoomView: ({ focusId, renderCard }: TaskZoomViewProps) => renderCard(focusId),
}));

type Row = GoalMyStep & GoalNodeWithChildren;

/** One row shape for every list, so the same task can appear in all of them. */
const node = (id: string, title: string, visibility: Row["visibility"] = "public"): Row => ({
  id,
  title,
  visibility,
  status: "reviewed",
  leaf_type: "human",
  labels: [],
  requirements: [],
  links: [],
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
  parent_id: null,
  done_check: null,
  next_action: null,
  leaf_who: null,
  leaf_what: null,
  leaf_how: null,
  leaf_follow_up: null,
  split_hypothesis: null,
  split_prediction: null,
  split_assumptions: null,
  split_at: null,
  claimed_by: null,
  claimed_at: null,
  duration_minutes: null,
  verification_level: null,
  overtaken_note: null,
  unclear_reason: null,
  created_by: null,
  children: [],
  child_count: 0,
  done_child_count: 0,
  idle_days: 0,
  blocks_open: 0,
  goal_id: "g1",
  goal_title: "A goal",
  goal_visibility: visibility,
  claimed_by_me: false,
  blocked: false,
  waits_for: [],
});

const PUBLIC_ROWS = [node("p1", "Plant a tree")];
const ROWS: Record<string, Row[]> = {
  ada: [node("s1", PRIVATE_TITLE, "private"), ...PUBLIC_ROWS],
  bob: [node("s2", "Bob's own plan", "private"), ...PUBLIC_ROWS],
  nobody: PUBLIC_ROWS,
};

const session = (id: string, expiresIn = 3600) => ({
  access_token: `token-${id}`,
  refresh_token: `refresh-${id}`,
  token_type: "bearer",
  expires_in: expiresIn,
  expires_at: Math.floor(Date.now() / 1000) + expiresIn,
  user: { id, email: `${id}@example.com`, created_at: "2026-01-01T00:00:00Z" },
});

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

/** Every read, as `<person> <path>`. */
let reads: string[] = [];
/** Reads this matches wait until `release` is called. */
let held: (read: string) => boolean = () => false;
let release: () => void = () => {};

/** Waits while `read` is held back. */
const untilReleased = async (read: string): Promise<void> => {
  if (!held(read)) return;
  await new Promise<void>((resolve) => {
    const before = release;
    release = () => {
      before();
      resolve();
    };
  });
};

const answer = (path: string, rows: Row[]): Response => {
  if (path === "/api/me/tasks") return json({ private_goals: [], claimed: [], steps: rows });
  if (path === "/api/roots" || path.startsWith("/api/views/")) return json(rows);
  return json({ error: "Not found" }, 404);
};

const server = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
  const url = new URL(input instanceof Request ? input.url : String(input));
  if (url.pathname.startsWith("/auth/v1/token")) {
    return json({ code: "refresh_token_not_found", message: "Invalid Refresh Token" }, 400);
  }
  if (url.pathname.startsWith("/auth/v1/")) return new Response(null, { status: 204 });
  const path = url.pathname.replace("/functions/v1/point-at", "");
  const token = new Headers(init?.headers).get("Authorization");
  const person = /token-(\w+)/.exec(String(token))?.[1] ?? "nobody";
  const read = `${person} ${path}${url.searchParams.has("max_cost") ? " free" : ""}`;
  reads.push(read);
  await untilReleased(read);
  return answer(path, ROWS[person]);
};

/** Another tab of the same browser: shares the stored session and tells this one about changes. */
const otherTab = async (event: string, next: ReturnType<typeof session> | null) => {
  if (next) window.localStorage.setItem(SESSION_KEY, JSON.stringify(next));
  else window.localStorage.removeItem(SESSION_KEY);
  const channel = new BroadcastChannel(SESSION_KEY);
  channel.postMessage({ event, session: next });
  await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
  channel.close();
};

/** The session ran out and the server no longer renews it. */
const expireSession = async () => {
  window.localStorage.setItem(SESSION_KEY, JSON.stringify(session("ada", -10)));
  const { getSupabase } = await import("@/shared/services/supabaseService");
  await act(async () => {
    await getSupabase().auth.getSession();
  });
};

const ENDINGS = [
  ["the session expired", expireSession],
  ["the person signed out in another tab", () => otherTab("SIGNED_OUT", null)],
] as const;

const openApp = async (path: string) => {
  window.history.replaceState(null, "", path);
  const { default: App } = await import("@/App");
  render(<App />);
};

describe("App when the signed-in person changes", () => {
  beforeEach(() => {
    vi.resetModules();
    reads = [];
    held = () => false;
    release = () => {};
    vi.stubGlobal("fetch", vi.fn(server));
    window.localStorage.setItem(SESSION_KEY, JSON.stringify(session("ada")));
  });

  afterEach(async () => {
    release();
    cleanup();
    const { getSupabase } = await import("@/shared/services/supabaseService");
    await getSupabase().auth.stopAutoRefresh();
    vi.unstubAllGlobals();
  });

  it.each(ENDINGS)("should drop private rows from the home list when %s", async (_how, end) => {
    await openApp("/");
    expect(await screen.findByText(PRIVATE_TITLE)).toBeInTheDocument();
    held = (read) => read.startsWith("nobody");

    await end();
    expect(screen.queryByText(PRIVATE_TITLE)).not.toBeInTheDocument();

    release();
    expect(await screen.findByText("Plant a tree")).toBeInTheDocument();
    expect(screen.queryByText(PRIVATE_TITLE)).not.toBeInTheDocument();
  });

  it.each(ENDINGS)("should ask to sign in on My tasks when %s", async (_how, end) => {
    await openApp("/me");
    expect(await screen.findByText(PRIVATE_TITLE)).toBeInTheDocument();
    await end();
    expect(screen.queryByText(PRIVATE_TITLE)).not.toBeInTheDocument();
  });

  it("should drop private rows from the home list when the person signs out in the app", async () => {
    await openApp("/");
    expect(await screen.findByText(PRIVATE_TITLE)).toBeInTheDocument();
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Account" }));
    await user.click(await screen.findByRole("menuitem", { name: "Sign Out" }));
    await waitFor(() => expect(reads).toContain("nobody /api/roots"));
    await waitFor(() => expect(screen.queryByText(PRIVATE_TITLE)).not.toBeInTheDocument());
  });

  it("should drop the previous rows kept under a loading filter when the session ends", async () => {
    await openApp("/views/executor");
    expect(await screen.findByText(PRIVATE_TITLE)).toBeInTheDocument();
    held = (read) => read.endsWith("free");
    await userEvent.click(screen.getByText("No money needed"));
    expect(screen.getByText(PRIVATE_TITLE)).toBeInTheDocument();

    await expireSession();
    expect(screen.queryByText(PRIVATE_TITLE)).not.toBeInTheDocument();
  });

  it("should drop a private task shown from its list row when the session ends", async () => {
    held = (read) => read.startsWith("ada /api/nodes");
    await openApp("/");
    await userEvent.click(await screen.findByText(PRIVATE_TITLE));
    await waitFor(() => expect(reads).toContain("ada /api/nodes/s1"));
    expect(screen.getByText(PRIVATE_TITLE)).toBeInTheDocument();

    await expireSession();
    expect(window.location.pathname).toBe("/nodes/s1");
    expect(screen.queryByText(PRIVATE_TITLE)).not.toBeInTheDocument();
  });

  it("should ignore the answer when a request was still in flight as the session ended", async () => {
    held = (read) => read === "ada /api/roots";
    await openApp("/");
    await waitFor(() => expect(reads).toContain("ada /api/roots"));

    await expireSession();
    await act(async () => {
      release();
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    expect(await screen.findByText("Plant a tree")).toBeInTheDocument();
    expect(screen.queryByText(PRIVATE_TITLE)).not.toBeInTheDocument();
  });

  it("should show only the next person's rows when the account is switched in another tab", async () => {
    await openApp("/");
    expect(await screen.findByText(PRIVATE_TITLE)).toBeInTheDocument();
    await otherTab("SIGNED_IN", session("bob"));
    expect(await screen.findByText("Bob's own plan")).toBeInTheDocument();
    expect(screen.queryByText(PRIVATE_TITLE)).not.toBeInTheDocument();
  });

  it("should keep the loaded rows when the same person's session is only refreshed", async () => {
    await openApp("/");
    expect(await screen.findByText(PRIVATE_TITLE)).toBeInTheDocument();
    await otherTab("TOKEN_REFRESHED", session("ada"));
    expect(screen.getByText(PRIVATE_TITLE)).toBeInTheDocument();
    expect(reads.filter((read) => read.endsWith("/api/roots"))).toEqual(["ada /api/roots"]);
  });
});
