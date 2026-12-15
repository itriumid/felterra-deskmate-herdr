// Harvest Watch's rules (mods/deskmate/games/harvest-rules.js), without Herdr or a screen.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  KINDS,
  SACKS,
  GRANARY_X,
  WAVE_PAUSE,
  LEAVING,
  FLOOR_ROOM,
  wave,
  newField,
  pickWord,
  spawn,
  type,
  release,
  step,
  accuracy,
  letterOf,
} from "../mods/deskmate/games/harvest-rules.js";

/** A repeatable stand-in for Math.random. */
const seeded =
  (seed = 1) =>
  () =>
    (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
const field = () => newField(480, 340, seeded());
const typeWord = (on, word) => [...word].map((letter) => type(on, letter));
const pest = (on, overrides) => {
  const made = {
    id: on.nextId++,
    kind: "crow",
    word: "rice",
    typed: 0,
    x: 300,
    y: 100,
    lane: 0,
    born: on.clock,
    leaving: null,
    leftAt: 0,
    ...overrides,
  };
  on.pests.push(made);
  return made;
};

test("every word is lowercase letters, and each kind's words are its own", () => {
  const all = Object.values(KINDS).flatMap((kind) => kind.words);
  for (const word of all) assert.match(word, /^[a-z]+$/, word);
  assert.equal(new Set(all).size, all.length, "no word in two lists");
  for (const word of KINDS.crow.words) assert.ok(word.length <= 4, word);
  for (const word of KINDS.boar.words) assert.ok(word.length >= 8, word);
});

test("waves grow, quicken, and bring monkeys from wave 2 and a boar from wave 3", () => {
  assert.deepEqual(wave(1).kinds, ["crow", "crow", "crow", "crow", "crow", "crow"]);
  assert.ok(wave(2).kinds.includes("monkey"));
  assert.ok(!wave(2).kinds.includes("boar"));
  assert.equal(wave(3).kinds.filter((kind) => kind === "boar").length, 1);
  assert.ok(wave(5).kinds.length > wave(4).kinds.length);
  assert.ok(wave(5).every < wave(1).every);
  assert.ok(wave(5).speedUp > wave(1).speedUp);
  assert.ok(wave(40).every >= 700, "never faster than one pest every 0.7 s");
});

test("a new pest's word never starts with a letter already on the field", () => {
  const on = field();
  for (let index = 0; index < 12; index++) {
    on.wave = wave(4);
    on.spawned = index % on.wave.kinds.length;
    assert.ok(spawn(on));
  }
  const firsts = on.pests.map((one) => one.word[0]);
  assert.equal(new Set(firsts).size, firsts.length);
});

test("pests start low enough that their drawings and swings stay on the field", () => {
  const on = field();
  for (let index = 0; index < 60; index++) {
    on.pests = [];
    on.wave = wave(4);
    on.spawned = index % on.wave.kinds.length;
    spawn(on);
    const [made] = on.pests;
    assert.ok(made.y >= 40, `${made.kind} at ${made.y}`);
    assert.ok(made.y <= on.height - FLOOR_ROOM, `${made.kind} at ${made.y}`);
  }
});

test("no word is picked when every first letter is taken", () => {
  const on = field();
  for (const letter of "abcdefghijklmnopqrstuvwxyz") pest(on, { word: `${letter}xx` });
  assert.equal(pickWord(on, "crow"), null);
  on.wave = wave(1);
  assert.equal(spawn(on), false);
});

test("typing a word shoos its pest and scores its letters and a bonus for its length", () => {
  const on = field();
  const crow = pest(on, { word: "rice" });
  assert.deepEqual(typeWord(on, "rice"), ["hit", "hit", "hit", "shooed"]);
  assert.equal(crow.leaving, "shooed");
  assert.equal(on.score, 4 * KINDS.crow.points + 4 * 5);
  assert.equal(on.shooed, 1);
  assert.equal(on.target, null);
});

test("the first letter picks the nearest pest that starts with it, and stays on it", () => {
  const on = field();
  const far = pest(on, { word: "reed", x: 400 });
  const near = pest(on, { word: "rice", x: 200 });
  type(on, "r");
  assert.equal(on.target, near.id);
  assert.equal(type(on, "e"), "miss", "the next letter goes to the pest being typed");
  assert.equal(near.typed, 1);
  assert.equal(far.typed, 0);
});

test("a wrong letter is a miss and lowers accuracy; Backspace lets go and starts the word over", () => {
  const on = field();
  const crow = pest(on, { word: "mud" });
  assert.equal(accuracy(on), 1);
  type(on, "m");
  assert.equal(type(on, "x"), "miss");
  assert.equal(type(on, "q"), "miss", "a letter no pest starts with");
  assert.equal(accuracy(on), 1 / 3);
  release(on);
  assert.equal(crow.typed, 0);
  assert.equal(on.target, null);
  assert.deepEqual(typeWord(on, "mud").at(-1), "shooed");
});

test("each right letter pushes a boar back", () => {
  const on = field();
  const boar = pest(on, { kind: "boar", word: "scarecrow", x: 200 });
  type(on, "s");
  type(on, "c");
  assert.equal(boar.x, 200 + 2 * KINDS.boar.push);
});

test("a pest that reaches the granary takes a sack; the last sack ends the game", () => {
  const on = field();
  on.spawned = on.wave.kinds.length; // nothing more to come in
  for (let sack = SACKS; sack > 0; sack--) {
    const thief = pest(on, { x: GRANARY_X + 1 });
    on.target = thief.id;
    const events = step(on, 100);
    assert.ok(events.includes("stole"));
    assert.equal(thief.leaving, "stole");
    assert.equal(on.target, null);
    assert.equal(on.sacks, sack - 1);
  }
  assert.equal(on.over, true);
  assert.equal(type(on, "r"), "ignored");
  assert.deepEqual(step(on, 100), []);
});

test("pests come in one at a time after the wave's pause, from the right edge", () => {
  const on = field();
  step(on, WAVE_PAUSE - 10);
  assert.equal(on.pests.length, 0);
  step(on, 20);
  assert.equal(on.pests.length, 1);
  assert.ok(on.pests[0].x > on.width);
  step(on, on.wave.every);
  assert.equal(on.pests.length, 2);
  assert.ok(on.pests[0].x < on.pests[1].x, "the first has walked on");
});

test("shooed pests leave the screen, and the wave ends when its last pest is gone", () => {
  const on = field();
  while (on.spawned < on.wave.kinds.length) {
    step(on, 50);
    for (const one of on.pests) if (!one.leaving) typeWord(on, one.word);
  }
  const events = step(on, LEAVING + 10);
  assert.ok(events.includes("wave"));
  assert.equal(on.wave.number, 2);
  assert.equal(on.spawned, 0);
  assert.equal(on.pests.length, 0);
  assert.equal(on.sacks, SACKS);
});

test("a whole game plays out: someone who types every word clears waves; nobody typing loses", () => {
  const typist = field();
  for (let time = 0; time < 120_000 && !typist.over; time += 33) {
    step(typist, 33);
    const next = typist.pests.find((one) => !one.leaving && one.x < typist.width - 40);
    if (next && time % 330 === 0) typeWord(typist, next.word.slice(next.typed));
  }
  assert.ok(typist.wave.number >= 4, `reached wave ${typist.wave.number}`);
  assert.equal(accuracy(typist), 1);

  const idle = field();
  for (let time = 0; time < 120_000 && !idle.over; time += 33) step(idle, 33);
  assert.equal(idle.over, true);
  assert.equal(idle.wave.number, 1);
});

test("only plain letters type; shortcuts and other keys don't", () => {
  const plain = { shift: false, control: false, alt: false, platform: false, function: false };
  assert.equal(letterOf({ key: "a", key_char: "a", modifiers: plain }), "a");
  assert.equal(letterOf({ key: "a", key_char: "A", modifiers: { ...plain, shift: true } }), "a");
  assert.equal(letterOf({ key: "a", modifiers: { ...plain, platform: true } }), null);
  assert.equal(letterOf({ key: "c", modifiers: { ...plain, control: true } }), null);
  assert.equal(letterOf({ key: "space", key_char: " ", modifiers: plain }), null);
  assert.equal(letterOf({ key: "1", key_char: "1", modifiers: plain }), null);
  assert.equal(letterOf({ key: "backspace", modifiers: plain }), null);
});
