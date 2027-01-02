/**
 * A private step under a public goal (documentation/jobs/temp_job_task-visibility): its maker
 * works on it as usual; everyone else learns only that an open private step exists.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import type { Db } from "./db.ts";
import { createMigratedPglite } from "./pgliteDb.ts";
import { Store, type Node } from "./store.ts";

const OWNER_ID = "00000000-0000-4000-8000-00000000a11c";
const MAKER_ID = "00000000-0000-4000-8000-0000000000b0";
/** In every text the private step carries, so one search finds any leak. */
const SECRET = "zebrafish";
const MAKER = `Maker ${SECRET}`;
/** A split into one private step of the person who makes it. */
const mine = {
  visibility: "private" as const,
  hypothesis: "My part",
  children: [{ title: `My ${SECRET} step` }],
};

let db: Db;
let reset: () => Promise<void>;

beforeAll(async () => {
  ({ db, reset } = await createMigratedPglite());
}, 60_000);
afterAll(async () => db.close());
beforeEach(async () => {
  await reset();
  await db.query("insert into auth.users (id) values ($1), ($2) on conflict do nothing", [
    OWNER_ID,
    MAKER_ID,
  ]);
});

const as = <T>(viewer: string | null, fn: (s: Store) => Promise<T>) => Store.as(db, viewer, fn);
const parentRow = (id: string) => db.query("select * from nodes where id = $1", [id]);

/** A public goal with one public step, and a private step added by someone else. */
async function goalWithPrivateStep() {
  const { goal, open } = await as(OWNER_ID, async (s) => {
    const root = await s.createRoot(
      { title: "Plant a shared garden", labels: ["garden"] },
      "Owner"
    );
    const { children } = await s.split(
      root.id,
      { hypothesis: "A plot is enough", children: [{ title: "Find a plot" }] },
      "Owner"
    );
    return { goal: root, open: children[0] };
  });
  const before = await parentRow(goal.id);
  const split = await as(MAKER_ID, (s) =>
    s.split(
      goal.id,
      {
        visibility: "private",
        hypothesis: `${SECRET} hypothesis`,
        prediction: `${SECRET} prediction`,
        assumptions: `${SECRET} assumptions`,
        children: [{ title: `Ask the ${SECRET} neighbour`, labels: ["garden"], duration: "1h" }],
      },
      MAKER
    )
  );
  const step = split.children.find((c: Node) => c.title.includes(SECRET)) as Node;
  // Work on the step, so its leaf fields, claim, log and relations exist when others read.
  await as(MAKER_ID, async (s) => {
    await s.markLeaf(step.id, { type: "agent", done_check: `${SECRET} asked?` }, MAKER);
    await s.claim(step.id, MAKER, MAKER_ID);
    await s.report(step.id, { outcome: "progress", note: `${SECRET} note` }, MAKER);
    await s.relate({ fromId: step.id, toId: open.id, type: "related_to" }, MAKER);
  });
  return { goal, open, step, before };
}

describe("private steps under a public goal", () => {
  it("should belong to the person who adds it when the goal is someone else's", async () => {
    const { goal, step } = await goalWithPrivateStep();
    expect(step.visibility).toBe("private");
    await as(MAKER_ID, async (s) => {
      expect((await s.getNode(step.id)).title).toContain(SECRET);
      expect((await s.mySteps()).map((m) => [m.id, m.goal_id])).toContainEqual([step.id, goal.id]);
    });
    await as(OWNER_ID, async (s) => {
      await expect(s.getNode(step.id)).rejects.toThrow(`No node with id ${step.id}`);
    });
  });

  it("should refuse a private step when nobody is signed in", async () => {
    const goal = await as(OWNER_ID, (s) => s.createRoot({ title: "Plant a garden" }, "Owner"));
    await expect(
      as(null, (s) =>
        s.split(
          goal.id,
          { visibility: "private", hypothesis: "Mine", children: [{ title: "My own step" }] },
          "anonymous agent"
        )
      )
    ).rejects.toThrow(/Sign in/);
  });

  it("should leave the public goal's own record unchanged when a private step is added", async () => {
    const { goal, before } = await goalWithPrivateStep();
    expect(await parentRow(goal.id)).toEqual(before);
  });

  for (const [who, viewer] of [
    ["an anonymous visitor", null],
    ["another signed-in person", OWNER_ID],
  ] as const) {
    it(`should reveal only the count when ${who} reads around it`, async () => {
      const { goal, open, step } = await goalWithPrivateStep();
      const reads: Record<string, (s: Store) => Promise<unknown>> = {
        roots: (s) => s.rootsWithChildren(),
        focus: (s) => s.focus(goal.id),
        sibling: (s) => s.focus(open.id),
        neighbourhood: (s) => s.neighbourhood(goal.id, 3),
        graph: (s) => s.graph(goal.id),
        search: (s) => s.search(SECRET),
        donor: (s) => s.view("donor", { limit: 100 }),
        executor: (s) => s.view("executor", { limit: 100 }),
        reviewStats: (s) => s.reviewStats(),
        overlap: (s) => s.createRoot({ title: `Ask a ${SECRET}`, labels: ["garden"] }, "Reader"),
      };
      for (const [path, read] of Object.entries(reads)) {
        const seen = JSON.stringify(await as(viewer, read)).replaceAll(`Ask a ${SECRET}`, "");
        expect(seen, path).not.toContain(SECRET);
        expect(seen, path).not.toContain(step.id);
        expect(seen, path).not.toContain(MAKER_ID);
      }
      const { node, estimate } = await as(viewer, (s) => s.focus(goal.id));
      expect(node).toMatchObject({
        child_count: 1,
        done_child_count: 0,
        unseen_open_child_count: 1,
      });
      expect(estimate?.open_leaves ?? 0).toBe(0);
      const stats = await as(viewer, (s) => s.reviewStats());
      expect(stats.work_started_before_review).toBe(0);
    });
  }

  for (const [who, viewer] of [
    ["an anonymous caller", null],
    ["another signed-in person", OWNER_ID],
  ] as const) {
    it(`should answer as if the step did not exist, and change nothing, when ${who} writes to it`, async () => {
      const { open, step } = await goalWithPrivateStep();
      const root = await as(OWNER_ID, (s) => s.createRoot({ title: "Dig a pond" }, "Owner"));
      const secretRoot = await as(MAKER_ID, (s) =>
        s.createRoot({ title: `${SECRET} goal`, visibility: "private" }, MAKER)
      );
      const other = "Other";
      const two = { hypothesis: "Two", children: [{ title: "One" }] };
      const writes: Record<string, (s: Store, id: string) => Promise<unknown>> = {
        claim: (s, id) => s.claim(id, other, viewer),
        release: (s, id) => s.release(id, other),
        update: (s, id) => s.update(id, { title: "Changed" }, other),
        markLeaf: (s, id) => s.markLeaf(id, { type: "agent", done_check: "Done?" }, other),
        report: (s, id) => s.report(id, { outcome: "done" }, other),
        overtake: (s, id) => s.overtake(id, "Not needed", other),
        review: (s, id) => s.review(id, { verdict: "accept", reasoning: "Looks fine" }, other),
        relateTo: (s, id) => s.relate({ fromId: open.id, toId: id, type: "related_to" }, other),
        relateFrom: (s, id) => s.relate({ fromId: id, toId: open.id, type: "related_to" }, other),
        unrelate: (s, id) => s.unrelate({ fromId: id, toId: open.id, type: "related_to" }, other),
        split: (s, id) => s.split(id, two, other),
        splitPrivately: (s, id) => s.split(id, { ...two, visibility: "private" }, other),
        adoptUnder: (s, id) => s.adopt(id, { hypothesis: "Part", rootIds: [root.id] }, other),
        adoptIt: (s, id) => s.adopt(root.id, { hypothesis: "Part", rootIds: [id] }, other),
        visibility: (s, id) => s.setVisibility(id, "public", other),
        ...(viewer && {
          feedback: (s: Store, id: string) =>
            s.giveFeedback({ message: "About this", kind: "problem", nodeId: id }, other),
        }),
      };
      const state = async () => [
        await db.query("select * from nodes order by id"),
        await db.query("select * from node_events order by id"),
        await db.query("select * from node_assignments order by id"),
        await db.query("select * from node_relations order by id"),
        await db.query("select * from app_feedback"),
      ];
      const before = await state();
      const missing = "00000000-0000-4000-8000-000000000000";
      for (const [name, write] of Object.entries(writes)) {
        for (const id of [step.id, secretRoot.id, missing]) {
          const answer = await as(viewer, (s) => write(s, id)).catch((e: Error) => e);
          expect(String(answer), name).toBe(`Error: No node with id ${id}`);
        }
      }
      expect(await state()).toEqual(before);
    });

    it(`should keep private work out of every list when ${who} looks for work`, async () => {
      const goal = await as(OWNER_ID, (s) => s.createRoot({ title: "Plant a garden" }, "Owner"));
      const person = { done_check: "Done?", who: "Ada", what: "Ask", how: "By phone" };
      const { children } = await as(MAKER_ID, (s) =>
        s.split(
          goal.id,
          {
            ...mine,
            children: [
              { title: `${SECRET} run`, done_by: "agent", done_check: "Done?" },
              { title: `${SECRET} act`, done_by: "person", ...person },
              { title: `${SECRET} undecided` },
            ],
          },
          MAKER
        )
      );
      const lists = async (s: Store) => [
        ...(await s.view("donor", { limit: 100 })),
        ...(await s.view("executor", { limit: 100 })),
      ];
      const ids = children.map((c) => c.id);
      expect((await as(MAKER_ID, lists)).map((n) => n.id)).toEqual(expect.arrayContaining(ids));
      expect(JSON.stringify(await as(viewer, lists))).not.toContain(SECRET);
    });
  }

  it("should neither publish a private step nor hide the goal when its owner switches the goal", async () => {
    const goal = await as(OWNER_ID, (s) => s.createRoot({ title: "Plant a garden" }, "Owner"));
    await as(OWNER_ID, (s) => s.split(goal.id, mine, "Owner"));
    await as(OWNER_ID, (s) => s.setVisibility(goal.id, "public", "Owner"));
    await expect(as(OWNER_ID, (s) => s.setVisibility(goal.id, "private", "Owner"))).rejects.toThrow(
      /private step/
    );
    expect(JSON.stringify(await as(null, (s) => s.focus(goal.id)))).not.toContain(SECRET);
  });

  it("should let the goal close, still showing the count, when the open private step is someone else's", async () => {
    for (const reporter of [OWNER_ID, MAKER_ID]) {
      const { goal, open } = await goalWithPrivateStep();
      await as(OWNER_ID, async (s) => {
        const closed = await s.report(open.id, { outcome: "done" }, "Owner");
        expect(closed.parent_check).toContain(goal.title);
        expect((await s.mySteps()).map((m) => m.id)).toContain(goal.id);
      });
      await as(reporter, (s) => s.report(goal.id, { outcome: "done" }, "Reporter"));
      expect(await as(null, (s) => s.getNode(goal.id))).toMatchObject({
        status: "done",
        unseen_open_child_count: 1,
      });
    }
  });

  it("should still offer the public goal as thinking work when its only step is someone's private one", async () => {
    const goal = await as(OWNER_ID, (s) =>
      s.createRoot({ title: "Plant a garden", done_by: "split" }, "Owner")
    );
    const before = await parentRow(goal.id);
    await as(MAKER_ID, (s) => s.split(goal.id, mine, MAKER));
    expect(await parentRow(goal.id)).toEqual(before);
    expect((await as(null, (s) => s.view("donor"))).map((n) => n.id)).toContain(goal.id);
    expect((await as(OWNER_ID, (s) => s.mySteps())).map((n) => n.id)).toContain(goal.id);
  });

  it("should let only the owner's own private step stop the task from becoming a leaf", async () => {
    const leaf = { type: "agent" as const, done_check: "Planted?" };
    for (const [adder, refused] of [
      [MAKER_ID, false],
      [OWNER_ID, true],
    ] as const) {
      const goal = await as(OWNER_ID, (s) => s.createRoot({ title: "Plant a garden" }, "Owner"));
      await as(adder, (s) => s.split(goal.id, mine, "Adder"));
      const marked = as(null, (s) => s.markLeaf(goal.id, leaf, "Other"));
      if (refused) await expect(marked).rejects.toThrow(/1 private step/);
      else expect((await marked).leaf_type).toBe("agent");
    }
  });

  it("should keep steps of a private step private, and refuse a public one", async () => {
    const { step } = await goalWithPrivateStep();
    await as(MAKER_ID, async (s) => {
      await s.update(step.id, { leaf_type: null }, MAKER);
      const { children } = await s.split(
        step.id,
        { hypothesis: "Two parts", children: [{ title: "Ring the bell" }] },
        MAKER
      );
      expect(children[0].visibility).toBe("private");
      await expect(
        s.split(
          step.id,
          { visibility: "public", hypothesis: "Open", children: [{ title: "Bring cake" }] },
          MAKER
        )
      ).rejects.toThrow(/private too/);
    });
  });

  it("should leave other people's private steps private when a mixed goal is made public", async () => {
    // Not reachable through the tools; older data or a later rule could bring it about.
    const goal = await as(OWNER_ID, (s) =>
      s.createRoot({ title: "Plant a garden", visibility: "private" }, "Owner")
    );
    const [theirs] = await db.query<{ id: string }>(
      `insert into nodes (parent_id, title, owner_user_id, visibility)
       values ($1, $2, $3, 'private') returning id`,
      [goal.id, `${SECRET} step`, MAKER_ID]
    );
    await as(OWNER_ID, (s) => s.setVisibility(goal.id, "public", "Owner"));
    expect(JSON.stringify(await as(null, (s) => s.focus(goal.id)))).not.toContain(SECRET);
    await as(MAKER_ID, async (s) => {
      expect((await s.getNode(theirs.id)).visibility).toBe("private");
    });
  });

  it("should refuse to hide a goal when someone else's goal was placed under it", async () => {
    for (const other of [MAKER_ID, null]) {
      const goal = await as(OWNER_ID, (s) => s.createRoot({ title: "Plant a garden" }, "Owner"));
      const theirs = await as(other, (s) => s.createRoot({ title: "Dig a pond" }, "Other"));
      await as(OWNER_ID, async (s) => {
        await s.adopt(goal.id, { hypothesis: "Part of it", rootIds: [theirs.id] }, "Owner");
        await expect(s.setVisibility(goal.id, "private", "Owner")).rejects.toThrow(
          /someone else owns/
        );
      });
      expect((await as(null, (s) => s.getNode(theirs.id))).visibility).toBe("public");
    }
  });

  it("should let a goal without an owner close when someone has a private step under it", async () => {
    const goal = await new Store(db).createRoot({ title: "Plant a garden" }, "Before accounts");
    await as(MAKER_ID, (s) => s.split(goal.id, mine, MAKER));
    await as(OWNER_ID, (s) => s.report(goal.id, { outcome: "done" }, "Other"));
    expect((await as(null, (s) => s.getNode(goal.id))).status).toBe("done");
  });

  it("should refuse to close the goal when its owner has a private step open", async () => {
    const goal = await as(OWNER_ID, (s) => s.createRoot({ title: "Plant a garden" }, "Owner"));
    const { children } = await as(OWNER_ID, (s) => s.split(goal.id, mine, "Owner"));
    await as(MAKER_ID, (s) => s.split(goal.id, { ...mine, children: [{ title: "Dig" }] }, MAKER));
    const refusalFor = async (viewer: string | null) =>
      String(
        await as(viewer, (s) => s.report(goal.id, { outcome: "done" }, "Reporter")).catch(
          (e: Error) => e
        )
      );
    // The owner reads which step of theirs is open; someone who sees neither reads a count.
    expect(await refusalFor(OWNER_ID)).toContain(children[0].title);
    const toOthers = await refusalFor(null);
    expect(toOthers).toMatch(/2 private steps/);
    expect(toOthers).not.toContain(SECRET);
    await as(OWNER_ID, async (s) => {
      await s.report(children[0].id, { outcome: "done" }, "Owner");
      await s.report(goal.id, { outcome: "done" }, "Owner");
      expect((await s.getNode(goal.id)).status).toBe("done");
    });
  });
});

describe("relations between a private and a public task", () => {
  async function related(type: "blocked_by" | "overtakes", from: "public" | "private") {
    return as(MAKER_ID, async (s) => {
      const open = await s.createRoot({ title: "Water the plants" }, "Maker");
      const hidden = await s.createRoot(
        { title: `The ${SECRET} plan`, visibility: "private" },
        "Maker"
      );
      const [a, b] = from === "public" ? [open, hidden] : [hidden, open];
      await s.relate({ fromId: a.id, toId: b.id, type }, "Maker");
      return { open, hidden };
    });
  }

  it("should not name a private blocker when someone else is refused a split or reads the log", async () => {
    const { open } = await related("blocked_by", "public");
    const refusal = await as(OWNER_ID, (s) =>
      s.split(open.id, { hypothesis: "Two steps", children: [{ title: "Fill the can" }] }, "Other")
    ).catch((e: Error) => e);
    expect(String(refusal)).toMatch(/blocked by a private task/);
    expect(JSON.stringify(await as(null, (s) => s.focus(open.id)))).not.toContain(SECRET);
  });

  it("should say that their own task waits, but not for what, when a private task blocks it", async () => {
    const { open, hidden } = await related("blocked_by", "public");
    await as(OWNER_ID, (s) => s.claim(open.id, "Other", OWNER_ID));
    const steps = await as(OWNER_ID, (s) => s.mySteps());
    expect(steps).toMatchObject([{ id: open.id, blocked: true, waits_for: [] }]);
    expect(JSON.stringify(steps)).not.toContain(hidden.id);
  });

  it("should not say through what when a new relation would close a loop over a private task", async () => {
    const { open, hidden } = await related("blocked_by", "public");
    const other = await as(OWNER_ID, (s) => s.createRoot({ title: "Fill the can" }, "Other"));
    await as(MAKER_ID, (s) =>
      s.relate({ fromId: hidden.id, toId: other.id, type: "blocked_by" }, MAKER)
    );
    const refusal = await as(OWNER_ID, (s) =>
      s.relate({ fromId: other.id, toId: open.id, type: "blocked_by" }, "Other")
    ).catch((e: Error) => e);
    expect(String(refusal)).toMatch(/loop/);
    expect(String(refusal)).not.toContain(SECRET);
    expect(String(refusal)).not.toContain(hidden.id);
  });

  it("should not name the private task when it overtakes a public one", async () => {
    const { open, hidden } = await related("overtakes", "private");
    await as(MAKER_ID, (s) => s.report(hidden.id, { outcome: "done" }, MAKER));
    const seen = await as(null, (s) => s.focus(open.id));
    expect(seen.node.status).toBe("overtaken");
    expect(JSON.stringify(seen)).not.toContain(SECRET);
  });

  it("should leave a private task alone when someone else finishes the task that overtakes it", async () => {
    const { open, hidden } = await related("overtakes", "public");
    const result = await as(OWNER_ID, (s) => s.report(open.id, { outcome: "done" }, "Other"));
    expect(JSON.stringify(result)).not.toContain(SECRET);
    expect(JSON.stringify(result)).not.toContain(hidden.id);
    expect((await as(MAKER_ID, (s) => s.getNode(hidden.id))).status).toBe("proposed");
  });

  it("should refuse to remove a relation when the caller cannot see the task it starts from", async () => {
    const { open, hidden } = await related("overtakes", "private");
    await expect(
      as(OWNER_ID, (s) =>
        s.unrelate({ fromId: hidden.id, toId: open.id, type: "overtakes" }, "Other")
      )
    ).rejects.toThrow(/No node/);
  });
});
