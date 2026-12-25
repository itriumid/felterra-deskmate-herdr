// How drawings are read (mods/deskmate/art.js).

import test from "node:test";
import assert from "node:assert/strict";
import { runsOf, SUN, MOON } from "../mods/deskmate/art.js";
import * as games from "../mods/deskmate/games/art.js";
import { COLORS, DRAWINGS } from "../mods/deskmate/games/harvest-art.js";

/** Every drawing, with the characters it may use. */
const drawings = {
  sun: [SUN, "#"],
  moon: [MOON, "#"],
  flame: [games.FLAME, "#i"],
  cart: [games.CART, "#"],
  awning: [games.AWNING, "ab"],
  firefly: [games.FIREFLY, Object.keys(games.FIREFLY_COLORS)],
  grass: [games.GRASS, "#"],
  tiger: [games.TIGER, Object.keys(games.TIGER_COLORS)],
  "tiger, hit": [games.TIGER_HIT, Object.keys(games.TIGER_COLORS)],
  lantern: [games.LANTERN, Object.keys(games.LANTERN_COLORS)],
  "lantern, lit": [games.LANTERN, Object.keys(games.LANTERN_LIT)],
};
for (const [name, rows] of Object.entries(games.SUITS)) drawings[name] = [rows, "#"];
games.HOUSES.forEach((rows, index) => {
  drawings[`house ${index}`] = [rows, Object.keys(games.ROOF_COLORS)];
});
for (const [kind, frames] of Object.entries(DRAWINGS))
  frames.forEach((rows, index) => {
    drawings[`${kind} ${index}`] = [rows, Object.keys(COLORS[kind])];
  });

test("every drawing is a full rectangle, and every character in it has a color", () => {
  for (const [name, [rows, characters]] of Object.entries(drawings)) {
    for (const row of rows) {
      assert.equal(row.length, rows[0].length, `${name}: ${row}`);
      for (const character of row)
        assert.ok(character === "." || characters.includes(character), `${name}: ${character}`);
    }
  }
});

test("the tiger and the lanterns keep their size when hit", () => {
  assert.equal(games.TIGER.length, games.TIGER_HIT.length);
  assert.equal(games.TIGER[0].length, games.TIGER_HIT[0].length);
});

test("hills are joined into runs that cover every column once", () => {
  const heights = games.hills(100, [
    { height: 7, length: 46, shift: 5 },
    { height: 4, length: 19, shift: 0 },
  ]);
  assert.equal(heights.length, 100);
  assert.ok(heights.every((height) => height >= 0 && height <= 11));
  const covered = games
    .joined(heights)
    .flatMap(([column, count, height]) =>
      Array.from({ length: count }, (_, index) => [column + index, height]),
    );
  assert.deepEqual(covered, [...heights.entries()]);
});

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
