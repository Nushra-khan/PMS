import assert from "node:assert/strict";
import { test } from "node:test";

import { safeNextPath } from "../lib/auth/safe-redirect.ts";

const origin = "https://pms.example.com";

test("keeps paths on this site", () => {
  assert.equal(safeNextPath("/reset-password", origin), "/reset-password");
  assert.equal(safeNextPath("/goals?show=mine", origin), "/goals?show=mine");
});

test("refuses other sites, however they are spelled", () => {
  for (const value of [
    null,
    "",
    "https://evil.com",
    "//evil.com",
    "/\\evil.com",
    "/\\/evil.com",
    "/\tevil.com",
    "evil.com"
  ]) {
    assert.equal(safeNextPath(value, origin), "/dashboard", String(value));
  }
});
