/* scripts/docs.mjs: the lists in the owner's guide are complete, and the drift warning names the right docs */
import { test } from "node:test";
import assert from "node:assert/strict";
import { COMMANDS, WORKFLOWS, SECRETS, found, missing, fill } from "../scripts/docs.mjs";

test("every command, workflow and secret has a plain description", () => {
  const have = found();
  assert.deepEqual(have.commands.filter((c) => !COMMANDS[c]), []);
  assert.deepEqual(have.workflows.filter((w) => !WORKFLOWS[w]), []);
  assert.deepEqual(have.secrets.filter((s) => !SECRETS[s]), []);
});

test("a change asks for its doc, unless the doc changed too", () => {
  const ci = { path: ".github/workflows/test.yml", status: "M" };
  assert.deepEqual([...missing([ci]).keys()], ["README.md", "plan/OPERATIONS.md"]);
  assert.deepEqual([...missing([ci, { path: "README.md", status: "M" }]).keys()], ["plan/OPERATIONS.md"]);
  assert.deepEqual([...missing([{ path: "src/new.ts", status: "A" }]).keys()], ["README.md"]);
  assert.deepEqual([...missing([{ path: "src/trip.ts", status: "M" }]).keys()], []);
});

test("only the marked block is rewritten", () => {
  const text = "a\n<!-- gen:x -->\nold\n<!-- /gen -->\nb\n";
  assert.equal(fill(text, "x", ["- new"]), "a\n<!-- gen:x -->\n- new\n<!-- /gen -->\nb\n");
});
