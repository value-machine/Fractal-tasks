const { describe, test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const {
  REPO_SETTINGS,
  parseRepoFromRemote,
  repoSettingsDrift,
  buildRepoPatch,
  buildRulesetPayload,
  rulesetDrift,
  findActionsIntegrationId,
  runCli,
} = require("./setup-github-repo.cjs");

const ACTIONS_ID = 4242;
const REPO = "acme/app";

/** A ruleset as GitHub returns it once the payload this script builds was applied. */
function syncedRuleset() {
  return { id: 7, ...buildRulesetPayload(ACTIONS_ID) };
}

describe("setup-github-repo", () => {
  describe("parseRepoFromRemote", () => {
    for (const url of [
      "https://github.com/acme/app",
      "https://github.com/acme/app.git\n",
      "git@github.com:acme/app.git",
      "http://local_proxy@127.0.0.1:41234/git/acme/app",
    ]) {
      test(`should return owner/name when the remote is ${url.trim()}`, () => {
        assert.equal(parseRepoFromRemote(url), REPO);
      });
    }

    test("should return null when the remote has no owner/name", () => {
      assert.equal(parseRepoFromRemote("origin"), null);
    });
  });

  describe("merge options", () => {
    test("should report no drift and build no patch when every setting matches", () => {
      assert.deepEqual(repoSettingsDrift({ ...REPO_SETTINGS }), []);
      assert.equal(buildRepoPatch({ ...REPO_SETTINGS }), null);
    });

    test("should patch only the differing keys when some settings differ", () => {
      const current = { ...REPO_SETTINGS, allow_auto_merge: false, delete_branch_on_merge: false };
      assert.equal(repoSettingsDrift(current).length, 2);
      assert.deepEqual(buildRepoPatch(current), {
        allow_auto_merge: true,
        delete_branch_on_merge: true,
      });
    });

    test("should send the blank squash message with the title when the squash title changes", () => {
      const current = {
        ...REPO_SETTINGS,
        squash_merge_commit_title: "COMMIT_OR_PR_TITLE",
        squash_merge_commit_message: "PR_BODY",
      };
      assert.deepEqual(buildRepoPatch(current), {
        squash_merge_commit_title: "PR_TITLE",
        squash_merge_commit_message: "BLANK",
      });
    });
  });

  describe("main ruleset", () => {
    test("should report no drift when the ruleset equals the built payload", () => {
      assert.deepEqual(rulesetDrift(syncedRuleset(), ACTIONS_ID), []);
    });

    test("should report a missing ruleset when the repo has none", () => {
      assert.equal(rulesetDrift(null, ACTIONS_ID).length, 1);
    });

    test("should report each difference when the ruleset is looser than the mode table", () => {
      const ruleset = syncedRuleset();
      ruleset.enforcement = "disabled";
      ruleset.bypass_actors = [{ actor_id: 1 }];
      ruleset.rules = ruleset.rules
        .filter((rule) => rule.type !== "deletion")
        .map((rule) => {
          if (rule.type === "pull_request") {
            return {
              ...rule,
              parameters: { ...rule.parameters, allowed_merge_methods: ["merge", "squash"] },
            };
          }
          if (rule.type === "required_status_checks") {
            return {
              ...rule,
              parameters: {
                ...rule.parameters,
                required_status_checks: [{ context: "test", integration_id: 1 }],
              },
            };
          }
          return rule;
        });
      const drift = rulesetDrift(ruleset, ACTIONS_ID).join("\n");
      for (const expected of [
        "enforcement",
        "bypass",
        '"deletion": missing',
        "[merge,squash]",
        '"pr-title": missing',
        '"test": source',
      ]) {
        assert.ok(drift.includes(expected), `missing "${expected}" in:\n${drift}`);
      }
    });

    test("should not compare the check source when the Actions app id is unknown", () => {
      assert.deepEqual(rulesetDrift(syncedRuleset(), null), []);
    });

    test("should keep rules of other types when updating an existing ruleset", () => {
      const existing = { rules: [{ type: "required_linear_history" }, { type: "deletion" }] };
      const types = buildRulesetPayload(ACTIONS_ID, existing).rules.map((rule) => rule.type);
      assert.deepEqual(types.sort(), [
        "deletion",
        "non_fast_forward",
        "pull_request",
        "required_linear_history",
        "required_status_checks",
      ]);
    });

    test("should return the app id of the github-actions check run when one exists", () => {
      const checkRuns = {
        check_runs: [
          { app: { slug: "other-app", id: 1 } },
          { app: { slug: "github-actions", id: ACTIONS_ID } },
        ],
      };
      assert.equal(findActionsIntegrationId(checkRuns), ACTIONS_ID);
      assert.equal(findActionsIntegrationId({ check_runs: [] }), null);
    });
  });

  describe("runCli", () => {
    /** @type {string} */
    let tmpRoot;

    before(() => {
      tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "setup-github-repo-"));
      fs.mkdirSync(path.join(tmpRoot, "src", "config"), { recursive: true });
    });

    after(() => {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    });

    /** @param {string} mode */
    function setMode(mode) {
      fs.writeFileSync(
        path.join(tmpRoot, "src", "config", "git-workflow.json"),
        JSON.stringify({ mode })
      );
    }

    /**
     * A fake GitHub: holds repo settings and at most one ruleset, records every write.
     * @param {{settings?: Record<string, unknown>, ruleset?: any, denyWrites?: boolean, noRulesets?: boolean}} [start]
     */
    function fakeGitHub(start = {}) {
      const state = {
        settings: { default_branch: "main", fork: false, ...start.settings },
        ruleset: start.ruleset ?? null,
        /** @type {string[]} */
        writes: [],
      };
      /** @param {string[]} args @param {any} [body] */
      const gh = (args, body) => {
        const method = args[0] === "-X" ? args[1] : "GET";
        const route = args[args.length - 1];
        if (start.noRulesets && route.includes("/rulesets")) {
          throw Object.assign(new Error("gh failed"), {
            stderr: "gh: Upgrade your plan (HTTP 403)",
          });
        }
        if (method !== "GET") {
          if (start.denyWrites)
            throw Object.assign(new Error("gh failed"), { stderr: "gh: Not Found (HTTP 404)" });
          state.writes.push(`${method} ${route}`);
          if (method === "PATCH") Object.assign(state.settings, body);
          else state.ruleset = { id: 7, ...body };
          return null;
        }
        if (route === `repos/${REPO}`) return state.settings;
        if (route.startsWith(`repos/${REPO}/rulesets?`)) {
          return state.ruleset
            ? [{ id: 7, name: state.ruleset.name, target: state.ruleset.target }]
            : [];
        }
        if (route === `repos/${REPO}/rulesets/7`) return state.ruleset;
        if (route.endsWith("/check-runs"))
          return { check_runs: [{ app: { slug: "github-actions", id: ACTIONS_ID } }] };
        if (route.includes("/actions/runs")) return { total_count: 3 };
        throw new Error(`unexpected route ${route}`);
      };
      return { gh, state };
    }

    /** @param {string[]} argv @param {ReturnType<typeof fakeGitHub>} github */
    function run(argv, github) {
      let out = "";
      let err = "";
      const code = runCli(argv, {
        rootDir: tmpRoot,
        gh: github.gh,
        remoteUrl: `https://github.com/${REPO}.git`,
        stdout: (s) => (out += s),
        stderr: (s) => (err += s),
      });
      return { code, out, err };
    }

    test("should exit 0 without calling GitHub when the mode is model-a", () => {
      setMode("model-a");
      const github = fakeGitHub();
      const result = run([], github);
      assert.equal(result.code, 0);
      assert.match(result.out, /modes-ab\.md/);
      assert.deepEqual(github.state.writes, []);
    });

    test("should report drift and write nothing when run with --check on a fresh repo", () => {
      setMode("model-c");
      const github = fakeGitHub();
      const result = run(["--check"], github);
      assert.equal(result.code, 1);
      assert.match(result.out, /no "main" ruleset/);
      assert.deepEqual(github.state.writes, []);
    });

    test("should apply settings and ruleset, then report OK, when run on a fresh repo", () => {
      setMode("model-c");
      const github = fakeGitHub();
      const result = run([], github);
      assert.equal(result.code, 0, result.out + result.err);
      assert.deepEqual(github.state.writes, [`PATCH repos/${REPO}`, `POST repos/${REPO}/rulesets`]);
    });

    test("should write nothing when run a second time", () => {
      setMode("model-c");
      const github = fakeGitHub({ settings: { ...REPO_SETTINGS }, ruleset: syncedRuleset() });
      const result = run([], github);
      assert.equal(result.code, 0);
      assert.deepEqual(github.state.writes, []);
    });

    test("should update the existing ruleset in place when it drifts", () => {
      setMode("model-c");
      const ruleset = syncedRuleset();
      ruleset.rules = ruleset.rules.filter((rule) => rule.type !== "pull_request");
      const github = fakeGitHub({ settings: { ...REPO_SETTINGS }, ruleset });
      assert.equal(run([], github).code, 0);
      assert.deepEqual(github.state.writes, [`PUT repos/${REPO}/rulesets/7`]);
    });

    test("should exit 3 with the one command to hand over when the account lacks rights", () => {
      setMode("model-c");
      const result = run([], fakeGitHub({ denyWrites: true }));
      assert.equal(result.code, 3);
      assert.match(result.err, /pnpm setup:github/);
    });

    test("should set the merge options and say rulesets are missing when a private repo's plan has none", () => {
      setMode("model-c");
      const github = fakeGitHub({
        settings: { private: true, permissions: { admin: true } },
        noRulesets: true,
      });
      const result = run([], github);
      assert.equal(result.code, 1);
      assert.deepEqual(github.state.writes, [`PATCH repos/${REPO}`]);
      assert.match(result.out, /1 difference/);
      assert.match(result.out, /GitHub Free has them on public repos only/);
    });

    test("should still set the merge options when the Actions app id cannot be found", () => {
      setMode("model-c");
      const github = fakeGitHub();
      const inner = github.gh;
      github.gh = (args, body) => {
        const route = String(args[args.length - 1]);
        if (route.endsWith("/check-runs") || route.startsWith("apps/")) throw new Error("blocked");
        return inner(args, body);
      };
      const result = run([], github);
      assert.equal(result.code, 1);
      assert.deepEqual(github.state.writes, [`PATCH repos/${REPO}`]);
      assert.match(result.out, /no workflow has run/);
    });

    test("should name the Actions tab when a fork has never run a workflow", () => {
      setMode("model-c");
      const github = fakeGitHub({
        settings: { ...REPO_SETTINGS, fork: true },
        ruleset: syncedRuleset(),
      });
      const inner = github.gh;
      github.gh = (args, body) =>
        String(args[args.length - 1]).includes("/actions/runs")
          ? { total_count: 0 }
          : inner(args, body);
      const result = run(["--check"], github);
      assert.equal(result.code, 1);
      assert.match(result.out, new RegExp(`https://github.com/${REPO}/actions`));
    });
  });
});
