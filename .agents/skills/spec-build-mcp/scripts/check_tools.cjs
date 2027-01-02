#!/usr/bin/env node
/* global process, console */
/**
 * Checks the real `tools/list` answer of an MCP server. No dependencies, any subject.
 *
 * Usage:
 *   node check_tools.cjs <file.json> [--json]
 *   <file.json>: the tools/list result `{ "tools": [...] }` (optionally with "instructions"),
 *                a whole JSON-RPC answer, or a bare array of tools.
 *   To get one: npx @modelcontextprotocol/inspector --cli <command or URL> --method tools/list
 *   exit 0: no errors | 1: errors | 2: unreadable input
 */
const fs = require("fs");

const HINTS = ["readOnlyHint", "destructiveHint", "idempotentHint", "openWorldHint"];
const READS = /^(get|list|search|find|read|show|lookup|count|fetch)_/;
const REMOVES = /(^|_)(delete|remove|cancel|revoke|purge|erase)(_|$)/;
const LISTS = /^(list|search|find)_/;
const CALLER = /^(actor|caller|current_user|acting_as|on_behalf_of|agent_name|my_id|is_admin)$/;
const SWITCH = /^(action|operation|method|command)$/;
const ORDERS =
  /\b(you must|must always|always call|you should|never call|do not call|important:|critical:|read (this|it) (first|once)|before (using|calling) any)\b/i;
const MAX_NAME = 40;
const MAX_DESCRIPTION = 1024;
const MAX_INSTRUCTIONS = 2048;

const fieldsOf = (tool) => Object.entries(tool.inputSchema?.properties ?? {});
const hintsOf = (tool) => tool.annotations ?? {};
const unsetHints = (tool) => HINTS.filter((h) => typeof hintsOf(tool)[h] !== "boolean");

function allowsNull(field) {
  const variants = field?.anyOf ?? field?.oneOf ?? [];
  return [field?.type].flat().includes("null") || variants.some((v) => v?.type === "null");
}

/** One row per check on a whole tool: level, when it applies, what to say. */
const TOOL_CHECKS = [
  [
    "error",
    (t) => !/^[A-Za-z0-9_-]{1,64}$/.test(t.name),
    () => "name: use 1-64 letters, digits, _ or -",
  ],
  [
    "warning",
    (t) => t.name.length > MAX_NAME,
    () => `name: over ${MAX_NAME} characters, and clients add a prefix`,
  ],
  ["error", (t) => !(t.title ?? hintsOf(t).title), () => "title is missing"],
  ["error", (t) => unsetHints(t).length > 0, (t) => `hints not set: ${unsetHints(t).join(", ")}`],
  [
    "error",
    (t) => hintsOf(t).readOnlyHint && hintsOf(t).destructiveHint,
    () => "hints say read-only and destructive",
  ],
  [
    "warning",
    (t) => READS.test(t.name) && hintsOf(t).readOnlyHint === false,
    () => "the name sounds like reading, the hint says it changes something",
  ],
  [
    "warning",
    (t) => REMOVES.test(t.name) && !hintsOf(t).destructiveHint,
    () => "the name sounds destructive, the hint does not say so",
  ],
  ["error", (t) => !t.description, () => "description is missing"],
  [
    "warning",
    (t) => (t.description ?? "").length > MAX_DESCRIPTION,
    (t) => `description: ${t.description.length} characters, move field meaning to the fields`,
  ],
  [
    "warning",
    (t) => ORDERS.test(t.description ?? ""),
    (t) =>
      `description gives the model an order ("${t.description.match(ORDERS)[0]}"); state a fact instead`,
  ],
  ["error", (t) => t.inputSchema?.type !== "object", () => "input is not an object"],
  [
    "error",
    (t) => ["anyOf", "oneOf", "allOf"].some((k) => t.inputSchema?.[k]),
    () => "input has an either/or at the top level",
  ],
  [
    "warning",
    (t) => LISTS.test(t.name) && !fieldsOf(t).some(([n]) => /cursor|page|offset/.test(n)),
    () => "a list without a way to the next page",
  ],
];

/** One row per check on a single input field. */
const FIELD_CHECKS = [
  ["error", (name) => !/^[A-Za-z0-9_.-]{1,64}$/.test(name), "name not allowed by some clients"],
  [
    "warning",
    (_name, field) => allowsNull(field),
    "accepts null; some clients reject that, prefer optional",
  ],
  ["warning", (name) => CALLER.test(name), "says who is calling; take that from the login"],
  [
    "warning",
    (name, field) => SWITCH.test(name) && field?.enum,
    "one tool for several actions; check that all have the same risk",
  ],
];

function checkTool(tool) {
  const found = TOOL_CHECKS.filter(([, applies]) => applies(tool)).map(([level, , say]) => ({
    level,
    tool: tool.name,
    message: say(tool),
  }));
  for (const [name, field] of fieldsOf(tool)) {
    for (const [level, applies, message] of FIELD_CHECKS) {
      if (applies(name, field))
        found.push({ level, tool: tool.name, message: `field ${name}: ${message}` });
    }
  }
  return found;
}

function checkServer(names, instructions) {
  const twice = new Set(names.filter((n, i) => names.indexOf(n) !== i));
  const found = [...twice].map((tool) => ({ level: "error", tool, message: "name used twice" }));
  if (instructions.length > MAX_INSTRUCTIONS) {
    found.push({
      level: "warning",
      tool: "(instructions)",
      message: `${instructions.length} characters; some clients cut at ${MAX_INSTRUCTIONS}`,
    });
  }
  return found;
}

/** Findings and sizes for a tools/list answer. */
function check(input) {
  const body = input?.result ?? input;
  const tools = Array.isArray(body) ? body : body?.tools;
  if (!Array.isArray(tools)) throw new Error("no tools found");
  const instructions = body.instructions ?? "";
  const names = tools.map((t) => t.name);
  const sizes = tools
    .map((t) => ({ tool: t.name, characters: JSON.stringify(t).length }))
    .sort((a, b) => b.characters - a.characters);
  return {
    findings: [...tools.flatMap(checkTool), ...checkServer(names, instructions)],
    sizes,
    tools: tools.length,
    characters: sizes.reduce((sum, x) => sum + x.characters, 0) + instructions.length,
  };
}

function print(result, errors) {
  for (const f of result.findings) console.log(`${f.level.padEnd(7)} ${f.tool}: ${f.message}`);
  const largest = result.sizes.slice(0, 5).map((s) => `${s.tool} ${s.characters}`);
  console.log(
    `\n${result.tools} tools, ${result.characters} characters on connecting. Largest: ${largest.join(", ")}`
  );
  console.log(`${errors} errors, ${result.findings.length - errors} warnings`);
}

function main() {
  const [file, flag] = process.argv.slice(2);
  let result;
  try {
    result = check(JSON.parse(fs.readFileSync(file, "utf8")));
  } catch (err) {
    console.error(`check_tools: cannot read ${file ?? "(no file given)"}: ${err.message}`);
    process.exit(2);
  }
  const errors = result.findings.filter((f) => f.level === "error").length;
  if (flag === "--json") console.log(JSON.stringify(result, null, 2));
  else print(result, errors);
  process.exit(errors ? 1 : 0);
}

if (require.main === module) main();
module.exports = { check };
