import { test } from "node:test";
import assert from "node:assert/strict";
import { previewLink } from "../scripts/preview-phone.mjs";

test("each name has its own phone preview link", () => {
  assert.equal(previewLink("option-a").url, "https://wip-option-a-learntw.iamlaggingsobad.workers.dev");
  assert.notEqual(previewLink("option-b").url, previewLink("option-a").url);
});

test("a name that can't be part of an address is refused, so next-learntw can't be overwritten", () => {
  for (const bad of [undefined, "", "Option A", "-a", "a-", "a_b", "a".repeat(41)]) {
    assert.throws(() => previewLink(bad), /short name/);
  }
  assert.equal(previewLink("next").alias, "wip-next");
});
