/** Searching with an ordinary phrase, when not every word matches (documentation: point-at/README.md). */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import type { Db } from "./db.ts";
import { addAuthUsers, createMigratedPglite } from "./pgliteDb.ts";
import { Store } from "./store.ts";

const OWNER_ID = "00000000-0000-4000-8000-00000000a11c";
const OTHER_ID = "00000000-0000-4000-8000-0000000000b0";

let db: Db;
let reset: () => Promise<void>;

beforeAll(async () => {
  ({ db, reset } = await createMigratedPglite());
}, 60_000);
afterAll(async () => db.close());
beforeEach(async () => {
  await reset();
  await addAuthUsers(db, OWNER_ID, OTHER_ID);
});

const as = <T>(viewer: string | null, fn: (s: Store) => Promise<T>) => Store.as(db, viewer, fn);

async function addGoals(...titles: string[]) {
  await as(OWNER_ID, async (s) => {
    for (const title of titles) await s.createRoot({ title }, "Owner");
  });
}

/** A visitor's search, as titles plus the note that says how well they match. */
async function find(query: string, limit?: number, viewer: string | null = null) {
  const reply = await as(viewer, (s) => s.searchOrNearest(query, limit));
  return Array.isArray(reply)
    ? { titles: reply.map((t) => t.title) }
    : { note: reply.note, titles: reply.tasks.map((t) => t.title) };
}

describe("searching with an ordinary phrase", () => {
  it("should put the task with the most words first when no task has all of them", async () => {
    await addGoals(
      "Ask the school board for permission",
      "Clean the solar panels",
      "Paint the school",
      "Bake bread"
    );
    const { note, titles } = await find("school board solar panels permission");
    expect(titles).toEqual([
      "Ask the school board for permission",
      "Clean the solar panels",
      "Paint the school",
    ]);
    expect(note).toMatch(/No task has all/);
  });

  it("should rank by different words when another task repeats one word", async () => {
    // Postgres's text rank alone puts the repeated words first.
    const repeated = Array(10).fill("garden bench").join(" ");
    await addGoals("Garden bench workshop", repeated);
    expect((await find("garden bench workshop zeppelin")).titles).toEqual([
      "Garden bench workshop",
      repeated,
    ]);
  });

  it("should return only the full matches, as a plain list, when a task has all the words", async () => {
    await addGoals("Plant a shared garden", "Paint a garden fence");
    expect(await find("shared garden")).toEqual({ titles: ["Plant a shared garden"] });
  });

  it("should say so when no task has any of the words", async () => {
    await addGoals("Bake bread");
    const { note, titles } = await find("solar panels");
    expect(titles).toEqual([]);
    expect(note).toMatch(/No task has any/);
  });

  it("should not match on filler words when they are all a task shares with the phrase", async () => {
    await addGoals("Wait for the bus", "Zorg voor het eten");
    expect((await find("permission for the roof")).titles).toEqual([]);
    expect((await find("toestemming voor het dak")).titles).toEqual([]);
  });

  it("should not loosen the search when it leaves a word out with a minus", async () => {
    await addGoals("Paint the school");
    const { note, titles } = await find("solar panels -school");
    expect(titles).toEqual([]);
    expect(note).toMatch(/minus/);
  });

  it("should treat the words as plain text when the phrase holds signs, numbers or an address", async () => {
    await addGoals("Bake bread", "Ask O'Brien for 10 chairs");
    for (const query of [
      "10-5 chairs",
      "O'Brien & | ! ( sofa",
      "sofa c:\\chairs https://example.org/a-b O'Brien",
    ]) {
      expect((await find(query)).titles, query).toEqual(["Ask O'Brien for 10 chairs"]);
    }
  });

  it("should still answer when the query is a whole text", async () => {
    await addGoals("Plant a shared garden");
    const text = Array.from({ length: 2000 }, (_, i) => `word${i}`).join(" ");
    expect((await find(`aardvark garden ${text}`)).titles).toEqual(["Plant a shared garden"]);
  });

  it("should return at most ten partial matches when no limit is given", async () => {
    await addGoals(...Array.from({ length: 12 }, (_, i) => `Garden number ${i}`));
    expect((await find("garden workshop")).titles).toHaveLength(10);
    expect((await find("garden workshop", 3)).titles).toHaveLength(3);
    expect((await find("garden workshop", 50)).titles).toHaveLength(12);
  });
});

describe("partial matches on someone else's private tasks", () => {
  beforeEach(async () => {
    await addGoals("Plant a shared garden");
    await as(OWNER_ID, async (s) => {
      const [goal] = await s.search("garden");
      await s.createRoot({ title: "Zebrafish goal", visibility: "private" }, "Owner");
      await s.split(
        goal.id,
        {
          visibility: "private",
          hypothesis: "My part",
          children: [{ title: "Zebrafish step in the garden" }],
        },
        "Owner"
      );
    });
  });

  it("should find them when their owner searches", async () => {
    const { titles } = await find("zebrafish workshop", undefined, OWNER_ID);
    expect(titles.sort()).toEqual(["Zebrafish goal", "Zebrafish step in the garden"]);
  });

  for (const [who, viewer] of [
    ["a visitor", null],
    ["another signed-in person", OTHER_ID],
  ] as const) {
    it(`should answer as if they did not exist when ${who} searches`, async () => {
      const hidden = await as(viewer, (s) => s.searchOrNearest("zebrafish workshop"));
      const absent = await as(viewer, (s) => s.searchOrNearest("unicorn workshop"));
      expect(hidden).toEqual(absent);
      // Words that also match a public task: only that one, and nothing about the private step.
      const reply = JSON.stringify(
        await as(viewer, (s) => s.searchOrNearest("zebrafish garden workshop"))
      );
      expect(reply).toContain("Plant a shared garden");
      expect(reply).not.toMatch(/zebrafish/i);
    });
  }
});
