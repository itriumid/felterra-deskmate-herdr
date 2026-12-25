// Text measured, cut and broken into lines (mods/deskmate/text.js).

import test from "node:test";
import assert from "node:assert/strict";
import { measure, fit, wrap } from "../mods/deskmate/text.js";

test("a longer text is wider, and size scales it", () => {
  assert.ok(measure("Itrium Work") > measure("Itrium"));
  assert.equal(measure("Itrium", 33), 2 * measure("Itrium", 16.5));
  assert.equal(measure(""), 0);
});

test("a text that fits is left alone, and one that doesn't is cut with an ellipsis", () => {
  assert.equal(fit("Itrium", measure("Itrium")), "Itrium");
  const cut = fit("felterra-deskmate-herdr", 100);
  assert.match(cut, /^felterra.*…$/);
  assert.ok(measure(cut) <= 100);
});

test("lines break between words and stay within the width", () => {
  const text = "claude in Work is still waiting. Tompel has opinions about this.";
  const lines = wrap(text, 220);
  assert.ok(lines.length > 1);
  assert.equal(lines.join(" "), text);
  for (const entry of lines) assert.ok(measure(entry) <= 220, entry);
});

test("no more lines than asked for: the last one is cut", () => {
  const lines = wrap("one two three four five six seven eight nine ten eleven twelve", 90, 2);
  assert.equal(lines.length, 2);
  assert.match(lines[1], /…$/);
  assert.ok(measure(lines[1]) <= 90);
  assert.deepEqual(wrap("Short", 90, 1), ["Short"]);
});
