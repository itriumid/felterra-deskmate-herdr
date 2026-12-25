// Firefly Catch: thirty seconds, fireflies drift up out of the grass, click to catch them. If an
// agent finishes or needs you while you play, the fireflies fly home and the game says so: it
// never keeps you from your work. It's always night here, whichever theme is on: there's no seeing
// a firefly by day.

import { div } from "gpui-kit";
import { agents, checking } from "herdr";
import { best, keepBest, sprite } from "../kit.js";
import { gameCard, gameFrame, bestSoFar } from "./frame.js";
import { FIREFLY, FIREFLY_COLORS, GRASS, NIGHT, NIGHT_COLORS, hills, joined } from "./art.js";

const LENGTH = 30_000;
const LIFE = 2200;
const CELL = 3;
const TARGET = 34; // px across what a click has to hit
const HILL_CELL = 6;
const GRASS_CELL = 4;
/** The stars, as shares of the sky, and how big each is. */
const STARS = [
  [0.06, 0.12, 2],
  [0.14, 0.32, 2],
  [0.22, 0.08, 4],
  [0.31, 0.24, 2],
  [0.4, 0.1, 2],
  [0.47, 0.36, 2],
  [0.55, 0.16, 4],
  [0.63, 0.3, 2],
  [0.71, 0.06, 2],
  [0.9, 0.38, 2],
  [0.96, 0.14, 2],
];
/** A full moon, "#" its face and "o" its shadows. */
// prettier-ignore
const MOON = [
  "..####..",
  ".######.",
  "###o####",
  "########",
  "#####oo#",
  "##o##oo#",
  ".######.",
  "..####..",
];

const stateOf = (agent) => `${agent.address}:${agent.status}:${agent.since ?? agent.seq}`;

export default class Fireflies {
  init() {
    this.state = "ready"; // ready | playing | over
    this.flies = [];
    this.caught = 0;
    this.record = false; // the last round beat the best
    this.size = { width: 400, height: 280 };
  }

  start(cx) {
    this.state = "playing";
    this.flies = [];
    this.caught = 0;
    this.ends = Date.now() + LENGTH;
    this.why = null;
    this.record = false;
    // The states already waiting when the round starts, by agent and when they began: the same
    // agent finishing again later still ends the round.
    this.calm = new Set(
      agents()
        .filter((agent) => agent.status === "blocked" || agent.status === "done")
        .map(stateOf),
    );
    if (checking()) return;
    this.task = cx.timer.every(450, (cx) => this.tick(cx));
  }

  stop(why) {
    this.state = "over";
    this.why = why;
    // The fireflies fly home with the round: left on the field, they'd stay clickable under the
    // results and count past the best score already kept.
    this.flies = [];
    this.record = keepBest("fireflies", this.caught);
    this.task?.cancel?.();
  }

  tick(cx) {
    if (this.state !== "playing") return;
    const now = Date.now();
    const news = agents().find(
      (agent) =>
        (agent.status === "blocked" || agent.status === "done") && !this.calm.has(stateOf(agent)),
    );
    if (news)
      this.stop(
        `${news.program?.name ?? "Your agent"} ${news.status === "blocked" ? "needs you" : "finished"}. The fireflies flew home.`,
      );
    else if (now >= this.ends) this.stop("Time's up.");
    else {
      this.flies = this.flies.filter((fly) => now - fly.born < LIFE && !fly.caught);
      const { width, height } = this.size;
      for (let count = 0; count < 1 + Math.floor(Math.random() * 2); count++) {
        this.flies.push({
          id: Math.random().toString(36).slice(2),
          x: 8 + Math.random() * (width - TARGET - 16),
          y: 30 + Math.random() * (height - TARGET - 60),
          born: now,
          drift: 6 + Math.random() * 10,
        });
      }
    }
    cx.notify();
  }

  /** The sky, the moon and stars in it, the hills under it and the grass in front. */
  night() {
    const { width, height } = this.size;
    const band = Math.ceil(height / NIGHT.length);
    const ridge = hills(Math.ceil(width / HILL_CELL), [
      { height: 7, length: 46, shift: 5 },
      { height: 4, length: 19, shift: 0 },
    ]);
    const tuft = GRASS[0].length * GRASS_CELL;
    const box = () => div().absolute();
    return [
      ...NIGHT.map((color, index) =>
        box()
          .left(0)
          .top(index * band)
          .w_full()
          .h(band)
          .bg(color),
      ),
      ...STARS.map(([x, y, size]) =>
        box()
          .left(Math.round(x * width))
          .top(Math.round(y * height))
          .w(size)
          .h(size)
          .bg(NIGHT_COLORS.star),
      ),
      box()
        .left(Math.round(width * 0.8))
        .top(18)
        .children(sprite(MOON, { "#": NIGHT_COLORS.moon, o: "#d8cfa4" }, 4)),
      ...joined(ridge).map(([column, count, blocks]) =>
        box()
          .left(column * HILL_CELL)
          .top(height - 26 - blocks * HILL_CELL)
          .w(count * HILL_CELL)
          .h(blocks * HILL_CELL + 26)
          .bg(NIGHT_COLORS.hill),
      ),
      ...Array.from({ length: Math.ceil(width / tuft) }, (_, index) =>
        box()
          .left(index * tuft)
          .top(height - GRASS.length * GRASS_CELL - 6)
          .children(sprite(GRASS, { "#": NIGHT_COLORS.blade }, GRASS_CELL)),
      ),
      box()
        .left(0)
        .top(height - 8)
        .w_full()
        .h(8)
        .bg(NIGHT_COLORS.grass),
    ];
  }

  /** A firefly: its body and wings, and its lamp glowing on and off around them. */
  firefly(fly) {
    const [across, down] = [FIREFLY[0].length * CELL, FIREFLY.length * CELL];
    // The light around the lamp, near the bottom of the drawing, brightening and dimming.
    const glow = (size, dim, bright) =>
      div()
        .absolute()
        .left((TARGET - size) / 2)
        .top((TARGET - size) / 2 + 5)
        .w(size)
        .h(size)
        .bg(FIREFLY_COLORS.y)
        .loop("opacity", { from: dim, to: bright, period: 700 });
    return div()
      .id(`fly-${fly.id}`)
      .absolute()
      .left(fly.x)
      .top(fly.y)
      .w(TARGET)
      .h(TARGET)
      .cursor_pointer()
      .loop("top", { from: fly.y, to: fly.y - fly.drift, period: 1400 })
      .on_mouse_down("left", (_event, cx) => {
        if (fly.caught || this.state !== "playing") return;
        fly.caught = true;
        this.flies = this.flies.filter((other) => other !== fly);
        this.caught++;
        cx.notify();
      })
      .child(glow(24, 0.06, 0.2))
      .child(glow(15, 0.18, 0.5))
      .child(
        div()
          .absolute()
          .left((TARGET - across) / 2)
          .top((TARGET - down) / 2)
          .children(sprite(FIREFLY, FIREFLY_COLORS, CELL)),
      );
  }

  render(_cx) {
    const left =
      this.state === "playing" ? Math.max(0, Math.ceil((this.ends - Date.now()) / 1000)) : 0;
    const field = div()
      .id("field")
      .size_full()
      .relative()
      .bg(NIGHT[0])
      .overflow_hidden()
      .on_size_change((size, cx) => {
        this.size = size;
        cx.notify();
      })
      .children(this.night())
      .children(this.flies.map((fly) => this.firefly(fly)))
      .when(this.state !== "playing", (element) =>
        element.child(
          gameCard({
            id: "fireflies-go",
            heading: this.state === "over" ? `${this.caught} caught` : "Firefly Catch",
            lines: [
              ...(this.why ?? "Click the fireflies before they fade.").split(/(?<=\.) /),
              this.record
                ? "A new best."
                : this.state === "over" && best("fireflies") > 0 && `Best: ${best("fireflies")}`,
            ],
            action: this.state === "over" ? "Again" : "Start",
            start: (cx) => this.start(cx),
          }),
        ),
      );
    return gameFrame(
      "fireflies",
      this.state === "playing" ? `${this.caught} caught · ${left}s` : bestSoFar("fireflies"),
      field,
    );
  }
}
