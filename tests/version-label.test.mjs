import { test } from "node:test";
import assert from "node:assert/strict";
import { versionLabel } from "../scripts/build.mjs";

test("a Next build is numbered toward the next release; a release and a plain build show app-version", () => {
  assert.equal(versionLabel("v1.11.0", "next", 7), "v1.12.0-next.7");
  assert.equal(versionLabel("v1.11.2", "next", 1), "v1.12.0-next.1");
  assert.equal(versionLabel("v1.12.0", "next", null), "", "the release push, before its tag");
  assert.equal(versionLabel("v1.12.0", "next", 0), "", "the release push, after its tag");
  assert.equal(versionLabel("v1.11.0", "", 7), "");
});

test("a phone preview is named for its link", () => {
  assert.equal(versionLabel("v1.11.0", "wip.option-a", 0), "v1.12.0-wip.option-a");
  assert.equal(versionLabel("v1.12.0", "wip.a", null), "v1.12.0-wip.a");
});
