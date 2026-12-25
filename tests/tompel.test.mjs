// Tompel's decisions (mods/deskmate/tompel.js), without Herdr or a screen.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  decide,
  changes,
  line,
  key,
  closing,
  doing,
  pick,
  artWidth,
  ANTICS,
  PETS,
  WALK,
  SLEEP,
  SOUNDS,
  MEOW_AFTER,
  SWAT_AFTER,
} from "../mods/deskmate/tompel.js";
import { existsSync, readFileSync } from "node:fs";

const NOW = 1_000_000_000;
const options = { balloons: "needed", escalate: true };
const spaces = [
  { id: "s1", active: true },
  { id: "s2", active: false },
];
const agent = (overrides) => ({
  address: "t1",
  space: "s2",
  space_name: "website",
  tab_name: "1",
  tab_index: 1,
  status: "idle",
  since: NOW,
  focused: false,
  program: { name: "Claude Code" },
  ...overrides,
});
const run = (agents, extra = {}) =>
  decide({ agents, spaces, quiet: false, options, now: NOW, ...extra });

test("he naps when nothing runs", () => {
  assert.equal(run([]).pose, "sleep");
  assert.equal(run([]).spot, "s1");
});

test("he sits by the shown space while agents idle", () => {
  const decision = run([agent({ status: "idle" })]);
  assert.equal(decision.pose, "rest");
  assert.equal(decision.spot, "s1");
});

test("he knits while agents work, faster the more are busy, never faster than 350 ms a stitch", () => {
  assert.equal(run([agent({ status: "working" })]).pose, "knit");
  assert.equal(run([agent({ status: "working" })]).pace, 900);
  assert.equal(
    run([agent({ status: "working" }), agent({ address: "t2", status: "working" })]).pace,
    790,
  );
  const many = Array.from({ length: 9 }, (_, index) =>
    agent({ address: `t${index}`, status: "working" }),
  );
  assert.equal(run(many).pace, 350);
});

test("a blocked agent takes him to its space, and he gets louder as it waits", () => {
  assert.deepEqual(
    [run([agent({ status: "blocked" })]).spot, run([agent({ status: "blocked" })]).pose],
    ["s2", "alert"],
  );
  assert.equal(run([agent({ status: "blocked", since: NOW - MEOW_AFTER })]).pose, "grumpy");
  assert.equal(run([agent({ status: "blocked", since: NOW - SWAT_AFTER })]).pose, "swat");
  assert.equal(run([agent({ status: "blocked", since: NOW - SWAT_AFTER })]).level, 2);
});

test("with escalation off he stays at the first level", () => {
  const decision = decide({
    agents: [agent({ status: "blocked", since: NOW - SWAT_AFTER })],
    spaces,
    quiet: false,
    options: { ...options, escalate: false },
    now: NOW,
  });
  assert.equal(decision.pose, "alert");
});

test("the oldest blocked agent comes first, before anything done", () => {
  const decision = run([
    agent({ address: "t2", status: "done", space: "s1" }),
    agent({ address: "t3", status: "blocked", since: NOW - 5 }),
    agent({ address: "t4", status: "blocked", since: NOW - 50 }),
  ]);
  assert.equal(decision.agent.address, "t4");
});

test("a finished agent pleases him; looking at it or dismissing it ends that", () => {
  const done = agent({ status: "done" });
  assert.equal(run([done]).pose, "happy");
  assert.equal(run([{ ...done, focused: true }]).pose, "rest");
  assert.equal(run([done], { dismissed: [key(done)] }).pose, "rest");
});

test("a dismissal lasts only while the agent stays in that state", () => {
  const done = agent({ status: "done" });
  const later = { ...done, since: NOW + 10 };
  assert.equal(run([later], { dismissed: [key(done)] }).pose, "happy");
});

test("do not disturb curls him up in the corner, saying nothing", () => {
  const decision = run([agent({ status: "blocked" })], { quiet: true });
  assert.deepEqual([decision.spot, decision.pose, decision.balloon], ["corner", "sleep", false]);
});

test("balloons follow the setting", () => {
  assert.equal(run([agent({ status: "blocked" })]).balloon, true);
  const decision = decide({
    agents: [agent({ status: "blocked" })],
    spaces,
    quiet: false,
    options: { ...options, balloons: "never" },
    now: NOW,
  });
  assert.equal(decision.balloon, false);
});

test("notes record what changed", () => {
  const before = [agent({ status: "working" }), agent({ address: "t2", status: "idle" })];
  const after = [agent({ status: "done" }), agent({ address: "t3", status: "working" })];
  const texts = changes(before, after).map((change) => change.text);
  assert.deepEqual(texts, ["Claude Code in website finished.", "Claude Code in website left."]);
});

test("his lines name the agent and where it is", () => {
  assert.equal(line(agent({ status: "blocked" })), "Claude Code in website is waiting for you.");
  assert.equal(
    line(agent({ status: "blocked", tab_name: "fix login" }), 2).startsWith(
      "Claude Code in website › fix login has waited ten minutes",
    ),
    true,
  );
  assert.equal(line(agent({ status: "done" })), "Claude Code in website finished.");
});

test("a state with no since still escalates and gets its own key each time", async () => {
  const { withSince } = await import("../mods/deskmate/tompel.js");
  const seen = new Map();
  const blocked = agent({ status: "blocked", since: null });
  const first = withSince([blocked], seen, NOW - SWAT_AFTER)[0];
  assert.equal(run([withSince([blocked], seen, NOW)[0]]).pose, "swat");
  withSince([agent({ status: "working", since: null })], seen, NOW);
  const again = withSince([blocked], seen, NOW)[0];
  assert.notEqual(key(first), key(again));
});

test("closing a tab or space asks when something still runs, per the setting", () => {
  const busy = closing({
    kind: "space",
    name: "website",
    running: ["Claude Code", "nvim", "Claude Code"],
    confirm: "processes",
  });
  assert.equal(busy.ask, true);
  assert.equal(busy.title, "Close the space website?");
  assert.equal(busy.text, "Claude Code and nvim are still running in it. Closing ends them.");
  const idle = closing({ kind: "tab", name: "4", running: [], confirm: "processes" });
  assert.equal(idle.ask, false);
  assert.equal(idle.text, "The tab goes away.");
  assert.equal(closing({ kind: "tab", name: "4", running: [], confirm: "always" }).ask, true);
  assert.equal(closing({ kind: "tab", name: "4", running: ["nvim"], confirm: "never" }).ask, false);
  assert.equal(
    closing({ kind: "tab", name: "4", running: ["nvim"], confirm: "processes" }).text,
    "nvim is still running in it. Closing ends it.",
  );
});

test("a pet or an antic never comes twice running", () => {
  for (const moves of [PETS, ANTICS]) {
    for (const last of Object.keys(moves)) {
      for (const value of [0, 0.3, 0.6, 0.999])
        assert.notEqual(
          pick(moves, last, () => value),
          last,
        );
    }
  }
  assert.equal(
    pick({ only: {} }, "only", () => 0.5),
    "only",
  );
});

test("every frame a move names has been drawn", () => {
  for (const moves of [PETS, ANTICS]) {
    for (const [name, move] of Object.entries(moves)) {
      assert.ok(move.duration > 0, name);
      assert.ok(move.frames.length === 1 || move.period >= 100, name);
    }
  }
  const moves = [...Object.values(PETS), ...Object.values(ANTICS)].flatMap((move) => move.frames);
  const poses = ["rest", "blink", "alert", "grumpy", "swat", "happy", "knit-left", "knit-right"];
  // Both ways round, and at both sizes: four pixels to each of his, and as wide as kit.js expects.
  for (const frame of new Set([...moves, ...poses, ...WALK, ...SLEEP])) {
    for (const [folder, share] of [
      ["tompel", 1],
      ["tompel/small", 2],
    ]) {
      for (const way of ["", "-r"]) {
        const name = `${folder}/${frame}${way}.png`;
        const file = new URL(`../mods/deskmate/img/${name}`, import.meta.url);
        assert.ok(existsSync(file), name);
        const header = readFileSync(file).subarray(16, 24);
        assert.equal(header.readUInt32BE(0), (artWidth(frame) * 4) / share, name);
        assert.equal(header.readUInt32BE(4), (76 * 4) / share, name);
      }
    }
  }
});

test("what he's doing has words for it", () => {
  const say = (agents, more = {}) =>
    doing(decide({ agents, spaces, quiet: false, options, now: NOW, ...more }));
  assert.equal(say([]), "Tompel, asleep");
  assert.equal(say([agent({ status: "idle" })]), "Tompel, sitting by your space");
  assert.match(say([agent({ status: "working" })]), /knitting/);
  assert.match(say([agent({ status: "blocked", since: NOW })]), /^Tompel: .*waiting for you/);
  assert.equal(say([agent({ status: "blocked" })], { quiet: true }), "Tompel, asleep");
});

test("every sound he makes has a file", () => {
  for (const name of SOUNDS)
    assert.ok(existsSync(new URL(`../mods/deskmate/sounds/${name}.mp3`, import.meta.url)), name);
});
