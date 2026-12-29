/**
 * Feedback rules (documentation/jobs/temp_job_mcp-feedback/DECISIONS.md): signed-in people send it and
 * see the answer to their own; only a maintainer reads everyone's and settles it.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import type { Db } from "./db.ts";
import { createMigratedPglite } from "./pgliteDb.ts";
import { Store } from "./store.ts";

let db: Db;
let reset: () => Promise<void>;

const SENDER = "00000000-0000-4000-8000-0000000000a1";
const OTHER = "00000000-0000-4000-8000-0000000000b2";
const MAINTAINER = "00000000-0000-4000-8000-0000000000c3";

const as = <T>(viewer: string | null, fn: (store: Store) => Promise<T>) => Store.as(db, viewer, fn);
const send = (viewer: string, message: string, nodeId?: string) =>
  as(viewer, (s) => s.giveFeedback({ message, kind: "problem", nodeId }, "Sam via Claude"));

beforeAll(async () => {
  ({ db, reset } = await createMigratedPglite());
}, 60_000);
afterAll(async () => db.close());
beforeEach(async () => {
  await reset();
  await db.query("insert into auth.users (id) values ($1), ($2), ($3) on conflict do nothing", [
    SENDER,
    OTHER,
    MAINTAINER,
  ]);
  await db.query(
    "insert into contributors (user_id, display_name, is_maintainer) values ($1, 'Max', true)",
    [MAINTAINER]
  );
});

describe("sending feedback", () => {
  it("should keep the message as new when a signed-in person sends it", async () => {
    const item = await send(SENDER, "  The list is slow  ");
    expect(item).toMatchObject({
      message: "The list is slow",
      state: "new",
      sent_by: "Sam via Claude",
      mine: true,
    });
  });

  it("should refuse when nobody is signed in", async () => {
    await expect(
      as(null, (s) => s.giveFeedback({ message: "Hello", kind: "idea" }, "anonymous agent"))
    ).rejects.toThrow("Sign in");
  });

  it("should refuse a task the sender cannot see when it is someone else's private goal", async () => {
    const goal = await as(OTHER, (s) =>
      s.createRoot({ title: "Private goal", visibility: "private" }, "Olga")
    );
    await expect(send(SENDER, "About this", goal.id)).rejects.toThrow("No node");
    expect((await send(OTHER, "About this", goal.id)).node_id).toBe(goal.id);
  });
});

describe("reading feedback", () => {
  it("should show only their own when the reader is not a maintainer", async () => {
    await send(SENDER, "Mine");
    await send(OTHER, "Not mine");
    const list = await as(SENDER, (s) => s.listFeedback());
    expect(list.scope).toBe("own");
    expect(list.items.map((i) => i.message)).toEqual(["Mine"]);
  });

  it("should show everyone's, oldest first, when the reader is a maintainer", async () => {
    await send(SENDER, "First");
    await send(OTHER, "Second");
    const list = await as(MAINTAINER, (s) => s.listFeedback("new"));
    expect(list.scope).toBe("everyone");
    expect(list.items.map((i) => [i.message, i.mine])).toEqual([
      ["First", false],
      ["Second", false],
    ]);
  });
});

describe("settling feedback", () => {
  it("should leave the new list and tell the sender its task when it is planned", async () => {
    const { id } = await send(SENDER, "Slow list");
    await as(MAINTAINER, (s) =>
      s.settleFeedback({ id, state: "planned", task: "Tasks open instantly" })
    );
    expect((await as(MAINTAINER, (s) => s.listFeedback("new"))).items).toEqual([]);
    const [own] = (await as(SENDER, (s) => s.listFeedback())).items;
    expect(own).toMatchObject({ state: "planned", task: "Tasks open instantly" });
  });

  it("should keep the task when planned feedback is shipped with a reply", async () => {
    const { id } = await send(SENDER, "Slow list");
    await as(MAINTAINER, async (s) => {
      await s.settleFeedback({ id, state: "planned", task: "Faster list" });
      const shipped = await s.settleFeedback({ id, state: "shipped", reply: "Live now" });
      expect(shipped).toMatchObject({ state: "shipped", task: "Faster list", reply: "Live now" });
      const reopened = await s.settleFeedback({ id, state: "new" });
      expect(reopened).toMatchObject({ state: "new", task: null });
    });
  });

  it("should refuse when the caller is not a maintainer, even for their own", async () => {
    const { id } = await send(SENDER, "Slow list");
    await expect(
      as(SENDER, (s) => s.settleFeedback({ id, state: "closed", reply: "Never mind" }))
    ).rejects.toThrow("Only a maintainer");
  });

  it("should ask for a task or a reason when planned or closed without one", async () => {
    const { id } = await send(SENDER, "Slow list");
    await expect(as(MAINTAINER, (s) => s.settleFeedback({ id, state: "planned" }))).rejects.toThrow(
      "Name the task"
    );
    await expect(as(MAINTAINER, (s) => s.settleFeedback({ id, state: "closed" }))).rejects.toThrow(
      "Say in reply why"
    );
  });
});
