/**
 * Every new step says who does it (documentation/DOC_POINT_AT_PROCESS.md 3.1), against a real
 * Postgres built from our migrations.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import type { Db } from "./db.ts";
import { myTaskList } from "./myTaskList.ts";
import { addAuthUsers, createMigratedPglite } from "./pgliteDb.ts";
import { ProcessError, Store, type NewNodeInput } from "./store.ts";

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
const ALICE = "00000000-0000-4000-8000-00000000000a";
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

  it("should record a person, or still to split with its done check, when the report says so", async () => {
    const first = await callWithFollowUp();
    const person = await store.report(
      first.id,
      { outcome: "done", follow_up_step: personStep },
      AGENT
    );
    expect(person.follow_up).toMatchObject({ leaf_type: "human", leaf_who: personStep.who });
    const second = await callWithFollowUp();
    const split = await store.report(
      second.id,
      { outcome: "done", follow_up_step: { done_by: "split", done_check: "Is the date settled?" } },
      AGENT
    );
    expect(split.follow_up).toMatchObject({
      needs_split: true,
      leaf_type: null,
      done_check: "Is the date settled?",
    });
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
  it("should tell the four answers apart and name the gap when an agent reads my_tasks", async () => {
    await addAuthUsers(db, ALICE);
    const list = await Store.as(db, ALICE, async (s) => {
      const root = await s.createRoot({ title: "Hold a street party" }, "Alice");
      const { children } = await s.split(
        root.id,
        {
          hypothesis: "Enough for a party",
          children: [
            { title: "Call the caretaker", ...personStep },
            { title: "List the permits", done_by: "agent", done_check: "Is there a list?" },
            { title: "Arrange food", done_by: "split" },
            { title: "Arrange music" },
            { title: "Send the invitations" },
          ],
        },
        "Alice"
      );
      await s.relate({ fromId: children[4].id, toId: children[0].id, type: "blocked_by" }, "Alice");
      return myTaskList(s);
    });
    expect(list.steps.map((step) => step.done_by)).toEqual([
      "person",
      "agent",
      "to_split",
      "undecided",
      "undecided",
    ]);
    expect(list.undecided_note).toMatch(/^1 of these steps/);
  });
});

describe("still to split", () => {
  const toSplit = async () => {
    const { children } = await splitInto({ title: "Arrange food", done_by: "split" });
    expect(children[0]).toMatchObject({ needs_split: true, leaf_type: null });
    return children[0].id;
  };
  const answer = async (id: string) => {
    const { needs_split, leaf_type } = await store.getNode(id);
    return { needs_split, leaf_type };
  };

  it("should no longer be to split when it is marked as a leaf or split", async () => {
    const leaf = await toSplit();
    await store.markLeaf(leaf, { type: "agent", done_check: "Is there a plan?" }, AGENT);
    expect(await answer(leaf)).toEqual({ needs_split: false, leaf_type: "agent" });

    const parent = await toSplit();
    await store.split(parent, { hypothesis: "h", children: [{ title: "Ask a cook" }] }, AGENT);
    expect(await answer(parent)).toEqual({ needs_split: false, leaf_type: null });
  });

  it("should no longer be to split when it adopts a root", async () => {
    const parent = await toSplit();
    const root = await store.createRoot({ title: "Find a cook" }, AGENT);
    await store.adopt(parent, { hypothesis: "h", rootIds: [root.id] }, AGENT);
    expect((await answer(parent)).needs_split).toBe(false);
  });

  it("should be to split when a leaf is unmarked", async () => {
    const call = await store.createRoot({ title: "Call the caretaker", ...personStep }, AGENT);
    await store.update(call.id, { leaf_type: null }, AGENT);
    expect(await answer(call.id)).toEqual({ needs_split: true, leaf_type: null });
  });

  it("should record the answer on an existing step when update_node says it", async () => {
    const step = await store.createRoot({ title: "Arrange music" }, AGENT);
    expect((await answer(step.id)).needs_split).toBe(false);
    await store.update(step.id, { done_by: "split" }, AGENT);
    expect((await answer(step.id)).needs_split).toBe(true);
  });

  it("should refuse the answer when the step is a leaf, has children or is closed", async () => {
    const leaf = await store.createRoot({ title: "Call the caretaker", ...personStep }, AGENT);
    await expect(store.update(leaf.id, { done_by: "split" }, AGENT)).rejects.toThrow(/leaf/);
    const { root } = await splitInto({ title: "Arrange music" });
    await expect(store.update(root.id, { done_by: "split" }, AGENT)).rejects.toThrow(/children/);
    await store.report(leaf.id, { outcome: "done" }, AGENT);
    await expect(store.update(leaf.id, { done_by: "split" }, AGENT)).rejects.toThrow(/done/);
  });

  it("should change nothing when a link is refused inside a request", async () => {
    const links = [{ url: "mailto:hall@example.org", title: "Mail the hall" }];
    const id = await toSplit();
    const call = await store.createRoot({ title: "Call the caretaker", ...personStep }, AGENT);
    await Store.as(db, null, async (s) => {
      await expect(
        s.markLeaf(id, { type: "agent", done_check: "Done?", links }, AGENT)
      ).rejects.toThrow(ProcessError);
      await expect(s.update(call.id, { leaf_type: null, links }, AGENT)).rejects.toThrow(
        ProcessError
      );
    });
    expect(await answer(id)).toEqual({ needs_split: true, leaf_type: null });
    expect(await answer(call.id)).toEqual({ needs_split: false, leaf_type: "human" });
  });

  it("should tell a donor that it is still to split when work is listed", async () => {
    const id = await toSplit();
    const rows = await store.view("donor");
    expect(rows.find((row) => row.id === id)).toMatchObject({
      kind: "split",
      why: "Still to split, or confirm as a leaf if it now fits one turn",
    });
  });

  it("should read as a leaf when a function version without the column marks it", async () => {
    const id = await toSplit();
    await db.query("update nodes set leaf_type = 'agent', done_check = 'Done?' where id = $1", [
      id,
    ]);
    expect(await answer(id)).toEqual({ needs_split: true, leaf_type: "agent" });
    const agentRow = (await store.view("donor")).find((row) => row.id === id);
    expect(agentRow?.kind).toBe("run");
  });

  it("should keep answers and private goals hidden when the migration runs again", async () => {
    const id = await toSplit();
    await addAuthUsers(db, ALICE);
    const secret = await Store.as(db, ALICE, (s) =>
      s.createRoot({ title: "A private goal", visibility: "private" }, "Alice")
    );
    const file = "../../../migrations/20270101120000_point_at_needs_split.sql";
    const sql = readFileSync(join(import.meta.dirname, file), "utf8");
    for (const statement of sql
      .replace(/--.*$/gm, "")
      .split(";")
      .filter((part) => part.trim()))
      await db.query(statement);
    expect((await answer(id)).needs_split).toBe(true);
    await expect(store.getNode(secret.id)).rejects.toThrow(/No node/);
    const [access] = await db.query(
      `select has_table_privilege('anon', 'visible_nodes', 'select') as anon,
         has_table_privilege('authenticated', 'visible_nodes', 'select') as authenticated`
    );
    expect(access).toEqual({ anon: false, authenticated: false });
  });
});
