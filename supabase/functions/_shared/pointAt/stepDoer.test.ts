/**
 * Every new step says who does it (documentation/DOC_POINT_AT_PROCESS.md 3.1), against a real
 * Postgres built from our migrations.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import type { Db } from "./db.ts";
import { createMigratedPglite } from "./pgliteDb.ts";
import { Store, type NewNodeInput } from "./store.ts";

let db: Db;
let reset: () => Promise<void>;
let store: Store;

beforeAll(async () => {
  ({ db, reset } = await createMigratedPglite());
  store = new Store(db);
}, 60_000);
afterAll(async () => db.close());
beforeEach(async () => reset());

const AGENT = "agent-a";
const personStep = {
  done_by: "person" as const,
  done_check: "Was the message sent?",
  who: "The hall's caretaker",
  what: "Ask whether the hall is free on Friday",
  how: "By phone, before Tuesday",
};

async function splitInto(...children: NewNodeInput[]) {
  const root = await store.createRoot({ title: "Hold a street party" }, AGENT);
  const reply = await store.split(root.id, { hypothesis: "Enough for a party", children }, AGENT);
  return { root, ...reply };
}

describe("who does a new step", () => {
  it("should mark each child for a person or an agent when the split says so", async () => {
    const { children, undecided } = await splitInto(
      { title: "Call the caretaker", ...personStep, follow_up: "Handle the caretaker's answer" },
      { title: "List the permits", done_by: "agent", done_check: "Is there a list?" }
    );
    expect(children[0]).toMatchObject({
      leaf_type: "human",
      leaf_who: personStep.who,
      leaf_what: personStep.what,
      leaf_how: personStep.how,
      leaf_follow_up: "Handle the caretaker's answer",
    });
    expect(children[1]).toMatchObject({ leaf_type: "agent", done_check: "Is there a list?" });
    expect(undecided).toBeUndefined();
  });

  it("should save a child and name it in the reply when nothing says who does it", async () => {
    const { children, undecided } = await splitInto(
      { title: "Call the caretaker", ...personStep },
      { title: "Arrange music" },
      { title: "Arrange food", done_by: "split" }
    );
    expect(children).toHaveLength(3);
    expect(undecided?.steps).toEqual([{ id: children[1].id, title: "Arrange music" }]);
    expect(undecided?.note).toContain("mark_leaf");
  });

  it("should name every incomplete step and save nothing when a split misses leaf fields", async () => {
    const root = await store.createRoot({ title: "Hold a street party" }, AGENT);
    const split = store.split(
      root.id,
      {
        hypothesis: "Enough for a party",
        children: [
          { title: "Arrange food", done_by: "split" },
          { title: "Call the caretaker", done_by: "person", done_check: "Called?", who: " " },
          { title: "List the permits", done_by: "agent" },
        ],
      },
      AGENT
    );
    await expect(split).rejects.toThrow(
      /"Call the caretaker" needs who, what, how.*"List the permits" needs done_check/s
    );
    expect(await store.children(root.id)).toEqual([]);
    expect((await store.getNode(root.id)).split_at).toBeNull();
  });

  it("should refuse person fields when the step is not marked for a person", async () => {
    await expect(splitInto({ title: "Call the caretaker", who: "The caretaker" })).rejects.toThrow(
      /"Call the caretaker".*done_by: "person"/s
    );
  });

  it("should record who does a new root when create_root says so", async () => {
    const call = await store.createRoot({ title: "Call the caretaker", ...personStep }, AGENT);
    expect(call).toMatchObject({ leaf_type: "human", leaf_who: personStep.who });
    expect(call.undecided).toBeUndefined();
    const bare = await store.createRoot({ title: "Clean the park" }, AGENT);
    expect(bare.undecided?.steps).toEqual([{ id: bare.id, title: "Clean the park" }]);
  });
});

describe("who does a follow-up", () => {
  const callWithFollowUp = () =>
    store.createRoot(
      { title: "Call the caretaker", ...personStep, follow_up: "Handle the answer" },
      AGENT
    );

  it("should mark the follow-up when the report says who does it", async () => {
    const call = await callWithFollowUp();
    const reply = await store.report(
      call.id,
      {
        outcome: "done",
        follow_up_step: { done_by: "agent", done_check: "Is the date settled?" },
      },
      AGENT
    );
    expect(reply.follow_up).toMatchObject({ title: "Handle the answer", leaf_type: "agent" });
    expect(reply.undecided).toBeUndefined();
  });

  it("should name the follow-up in the reply when the report does not say who does it", async () => {
    const call = await callWithFollowUp();
    const reply = await store.report(call.id, { outcome: "done" }, AGENT);
    expect(reply.undecided?.steps).toEqual([
      { id: reply.follow_up?.id, title: "Handle the answer" },
    ]);
  });

  it("should leave the step open when the follow-up is incomplete", async () => {
    const call = await callWithFollowUp();
    await expect(
      store.report(call.id, { outcome: "done", follow_up_step: { done_by: "person" } }, AGENT)
    ).rejects.toThrow(/"Handle the answer" needs done_check, who, what, how/);
    expect((await store.getNode(call.id)).status).toBe("proposed");
  });

  it("should refuse an answer for a follow-up when the step has none", async () => {
    const call = await store.createRoot({ title: "Call the caretaker", ...personStep }, AGENT);
    await expect(
      store.report(call.id, { outcome: "done", follow_up_step: { done_by: "split" } }, AGENT)
    ).rejects.toThrow(/no follow-up/);
    expect((await store.getNode(call.id)).status).toBe("proposed");
  });
});

describe("a report that fails", () => {
  it("should undo everything when the follow-up cannot be created inside a request", async () => {
    const call = await store.createRoot(
      { title: "Call the caretaker", ...personStep, follow_up: "Handle the answer" },
      AGENT
    );
    // The MCP server catches errors inside the request's transaction, so that still commits.
    await db.query(`create function refuse_node() returns trigger language plpgsql as
      $$ begin raise exception 'refused'; end $$`);
    await db.query(
      "create trigger refuse_node_trg before insert on nodes for each row execute function refuse_node()"
    );
    try {
      await Store.as(db, null, async (s) => {
        await expect(s.report(call.id, { outcome: "done" }, AGENT)).rejects.toThrow(/refused/);
      });
    } finally {
      await db.query("drop trigger refuse_node_trg on nodes");
      await db.query("drop function refuse_node()");
    }
    expect((await store.getNode(call.id)).status).toBe("proposed");
  });

  it("should not create a follow-up when the leaf was unmarked before it was closed", async () => {
    const call = await store.createRoot(
      { title: "Call the caretaker", ...personStep, follow_up: "Handle the answer" },
      AGENT
    );
    await store.update(call.id, { leaf_type: null }, AGENT);
    expect(await store.report(call.id, { outcome: "done" }, AGENT)).not.toHaveProperty("follow_up");
  });
});

describe("a person's list", () => {
  it.todo("should tell the four answers apart and name the gap when an agent reads my_tasks");
});
