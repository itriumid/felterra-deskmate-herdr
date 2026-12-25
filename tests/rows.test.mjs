// The keyboard's moves through a list (mods/deskmate/rows.js).

import test from "node:test";
import assert from "node:assert/strict";
import { neighbor } from "../mods/deskmate/rows.js";

test("the keyboard goes row by row, round at the ends", () => {
  assert.equal(neighbor(["a", "b", "c"], "a", 1), "b");
  assert.equal(neighbor(["a", "b", "c"], "c", 1), "a");
  assert.equal(neighbor(["a", "b", "c"], "a", -1), "c");
});

test("from no row, or one that has gone, it starts at the near end", () => {
  assert.equal(neighbor(["a", "b"], null, 1), "a");
  assert.equal(neighbor(["a", "b"], "gone", -1), "b");
  assert.equal(neighbor([], null, 1), null);
});
