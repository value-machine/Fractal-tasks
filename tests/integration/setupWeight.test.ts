import { cruise } from "dependency-cruiser";
import extractTSConfig from "dependency-cruiser/config-utl/extract-ts-config";
import { describe, expect, it } from "vitest";

// tests/setup.ts runs before every test file, so every app module it reaches is loaded
// before every test. A fork saw its setup grow to 1,855 modules and a 0.5 s test take 26 s
// (decision log less-waiting D2). Tests that need app state import their own helper instead.
const MAX_APP_MODULES_IN_SETUP = 5;

describe("shared test setup weight", () => {
  it("should load at most a handful of app modules when the shared test setup is imported", async () => {
    const result = await cruise(
      ["tests/setup.ts"],
      { tsConfig: { fileName: "tsconfig.app.json" }, doNotFollow: { path: "node_modules" } },
      undefined,
      { tsConfig: extractTSConfig("tsconfig.app.json") }
    );
    if (typeof result.output === "string") throw new Error("unexpected string output");
    const appModules = result.output.modules
      .map((module) => module.source)
      .filter((source) => source.startsWith("src/"));

    expect(appModules.length, appModules.join("\n")).toBeLessThanOrEqual(MAX_APP_MODULES_IN_SETUP);
  }, 30_000);
});
