// How drawings are read (mods/deskmate/art.js).

import test from "node:test";
import assert from "node:assert/strict";
import { runsOf } from "../mods/deskmate/art.js";

test("a row's cells of one color are one run, and empty cells are none", () => {
  assert.deepEqual(runsOf(["..##o", ".....", "#.#.."]), [
    [2, 0, 2, "#"],
    [4, 0, 1, "o"],
    [0, 2, 1, "#"],
    [2, 2, 1, "#"],
  ]);
});

test("mirrored, a drawing faces the other way", () => {
  assert.deepEqual(runsOf(["##o.."], true), [
    [2, 0, 1, "o"],
    [3, 0, 2, "#"],
  ]);
});
