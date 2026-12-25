// The dock's sizes (mods/deskmate/layout.js): tiles hold their names, and Tompel's balloon stays
// between the top of the dock and the ledge, clear of the tiles under it.

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { measure } from "../mods/deskmate/text.js";
import { tileWidth, balloonShape, TILE_HEIGHT } from "../mods/deskmate/layout.js";
import { line } from "../mods/deskmate/tompel.js";

const layout = JSON.parse(readFileSync(new URL("../layouts/deskmate.json", import.meta.url)));
const ledge = (dock) => dock - 5 - (TILE_HEIGHT + 4) - 4;
const DOCKS = Object.values(layout.options.size.set).map((patch) => patch.dock.size.px);

const waiting = (tab, space = "felterra-deskmate-herdr") => ({
  status: "blocked",
  program: { name: "claude" },
  space_name: space,
  tab_name: tab,
  tab_index: 1,
});
const LABELS = ["Take me there", "Not now"];

test("a tile holds its name inside its outline and padding", () => {
  const name = "Project number 4";
  assert.ok(tileWidth(name) - 2 * (2 + 8) >= measure(name));
  assert.equal(tileWidth(name, 10) - tileWidth(name), 16);
});

test("the balloon fits between the top of the dock and the ledge at every size", () => {
  assert.equal(DOCKS.length, 3);
  const texts = [0, 1, 2].flatMap((level) => [
    line(waiting("api"), level),
    line(waiting("a tab with a very long name of its own, on and on"), level),
  ]);
  texts.push(
    "Hi.",
    "50 minutes of focus. Tompel says stretch, drink some water, look out a window.",
  );
  for (const text of texts) {
    for (const room of [260, 320, 420, 600, 1200]) {
      const shape = balloonShape({ text, labels: LABELS, room });
      assert.ok(shape.width <= room, `${shape.width} px in ${room} px: ${text}`);
      // 3 px of shadow under it, and 1 clear of the top.
      for (const dock of DOCKS) assert.ok(shape.height + 4 <= ledge(dock), `${dock}: ${text}`);
    }
  }
});

test("a short line gets a small balloon, and buttons go under it only where it's tight", () => {
  const short = balloonShape({ text: "claude in Work finished.", labels: ["Show me"], room: 800 });
  assert.equal(short.lines.length, 1);
  assert.equal(short.stacked, false);
  const long = balloonShape({ text: line(waiting("api"), 1), labels: LABELS, room: 800 });
  assert.equal(long.lines.length, 2);
  assert.ok(short.width < long.width);
  assert.equal(balloonShape({ text: "claude is done.", labels: LABELS, room: 300 }).stacked, true);
});

test("a long name keeps every letter there's room for", () => {
  const text = `${"W".repeat(35)} in Work finished.`;
  assert.equal(balloonShape({ text, room: 1200 }).lines.join(" "), text);
});

test("a balloon with nothing to press is only its words", () => {
  const shape = balloonShape({ text: "claude in Work left.", room: 800 });
  assert.equal(shape.width, Math.ceil(measure("claude in Work left.")) + 20);
});
