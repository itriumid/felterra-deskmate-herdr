// What a tab is called on screen (mods/deskmate/labels.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { tabLabel } from "../mods/deskmate/labels.js";

const HOME = "/Users/someone";
const panes = [
  { tab: "t1", cwd: "/Users/someone/Code/felterra-deskmate-herdr", focused: false },
  { tab: "t1", cwd: "/Users/someone/Code/website/", focused: true },
  { tab: "t2", cwd: null, focused: true },
  { tab: "t3", cwd: "/Users/someone", focused: true },
];

test("a named tab keeps its name", () => {
  assert.equal(tabLabel({ id: "t1", name: "Work" }, panes, HOME), "Work");
  assert.equal(tabLabel({ id: "t1", name: "v2 notes" }, panes, HOME), "v2 notes");
});

test("a numbered tab is called after its focused terminal's folder", () => {
  assert.equal(tabLabel({ id: "t1", name: "3" }, panes, HOME), "website");
  const unfocused = panes.map((pane) => ({ ...pane, focused: false }));
  assert.equal(tabLabel({ id: "t1", name: "3" }, unfocused, HOME), "felterra-deskmate-herdr");
});

test("the home folder reads as ~", () => {
  assert.equal(tabLabel({ id: "t3", name: "1" }, panes, HOME), "~");
});

test("with no folder to go by, the number stays", () => {
  assert.equal(tabLabel({ id: "t2", name: "2" }, panes, HOME), "2");
  assert.equal(tabLabel({ id: "t9", name: "4" }, panes, HOME), "4");
  assert.equal(tabLabel({ id: "t1", name: "5" }, [], HOME), "5");
});
