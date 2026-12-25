// Harvest Watch: pests cross the rice terraces toward the village granary, each carrying a word.
// Type the word to shoo the pest off; Backspace lets go of a word to start it over. Crows come
// first, monkeys from wave 2 and a boar from wave 3, which each right letter pushes back. Three
// pests reaching the granary end the day. As in Firefly Catch, an agent finishing or needing you
// ends the round too: the game never keeps you from your work.
//
// The rules live in harvest-rules.js and the drawings in harvest-art.js; this file draws them
// and passes the keys on.

import { div } from "gpui-kit";
import { agents, checking } from "herdr";
import { colors, button, tompelImage, accentLine, best, keepBest, BIG } from "../kit.js";
import { gameFrame } from "./frame.js";
import {
  GRANARY_X,
  WAVE_PAUSE,
  LEAVING,
  newField,
  type,
  release,
  step,
  accuracy,
  letterOf,
} from "./harvest-rules.js";
import { cellsOf, sizeOf } from "./harvest-art.js";

const CELL = 3;
const TICK = 33;
const SKY = "#bfe0e8";
const HILLS = "#8fb59a";
// The terraces, top to bottom, each a step lower and nearer, with a darker lip of earth.
const TERRACES = ["#a9cf7a", "#9cc46e", "#8fba63", "#82b058", "#76a64e"];
const LIP = "#5f8740";
const WOOD = "#6b4a32";
const THATCH = "#c9a25e";
const SACK = "#e6d3a3";

const stateOf = (agent) => `${agent.address}:${agent.status}:${agent.since ?? agent.seq}`;

/** A pest's drawing as one element of cells, `CELL` pixels each. */
function sprite(kind, frame, facingRight) {
  const { columns, rows } = sizeOf(kind);
  return div()
    .relative()
    .w(columns * CELL)
    .h(rows * CELL)
    .children(
      cellsOf(kind, frame, facingRight).map(([x, y, color]) =>
        div()
          .absolute()
          .left(x * CELL)
          .top(y * CELL)
          .w(CELL)
          .h(CELL)
          .bg(color),
      ),
    );
}

export default class Harvest {
  init(_properties, cx) {
    this.state = "ready"; // ready | playing | over
    this.record = false; // the last round beat the best
    this.size = { width: 500, height: 372 };
    this.focus = cx.focus_handle();
    this.field = null;
    this.face = null; // { pose, until }
    this.why = null;
  }

  start(cx) {
    this.field = newField(this.size.width, this.size.height);
    this.state = "playing";
    this.why = null;
    this.face = null;
    this.last = Date.now();
    this.sinceAgents = 0;
    // As in Firefly Catch: the states already waiting when the round starts don't end it.
    this.calm = new Set(
      agents()
        .filter((agent) => agent.status === "blocked" || agent.status === "done")
        .map(stateOf),
    );
    this.focus.focus();
    if (checking()) return;
    this.task?.cancel?.();
    this.task = cx.timer.every(TICK, (cx) => this.tick(cx));
  }

  stop(why) {
    this.state = "over";
    this.why = why;
    this.record = keepBest("harvest", this.field.score);
    this.task?.cancel?.();
  }

  tick(cx) {
    if (this.state !== "playing") return;
    const now = Date.now();
    const elapsed = Math.min(100, now - this.last);
    this.last = now;
    this.sinceAgents += elapsed;
    if (this.sinceAgents >= 450) {
      this.sinceAgents = 0;
      const news = agents().find(
        (agent) =>
          (agent.status === "blocked" || agent.status === "done") && !this.calm.has(stateOf(agent)),
      );
      if (news) {
        this.stop(
          `${news.program?.name ?? "Your agent"} ${news.status === "blocked" ? "needs you" : "finished"}. The pests can wait.`,
        );
        cx.notify();
        return;
      }
    }
    const events = step(this.field, elapsed);
    if (events.includes("stole")) this.face = { pose: "grumpy", until: now + 900 };
    if (events.includes("over")) this.stop("The pests got the last sack.");
    cx.notify();
  }

  key(event, cx) {
    if (this.state !== "playing") {
      if (event.key === "enter" || event.key === "space") this.start(cx);
      return;
    }
    if (event.key === "backspace" || event.key === "escape") {
      release(this.field);
      cx.notify();
      return;
    }
    const letter = letterOf(event);
    if (!letter) return;
    if (type(this.field, letter) === "shooed")
      this.face = { pose: "happy", until: Date.now() + 700 };
    cx.notify();
  }

  /** The terraces, the hills behind them, and a few rows of rice on each. */
  landscape() {
    const { width, height } = this.size;
    const top = 34;
    const band = Math.ceil((height - top) / TERRACES.length);
    const scenery = [
      div()
        .absolute()
        .left(0)
        .top(0)
        .w_full()
        .h(top + 4)
        .bg(SKY),
      div()
        .absolute()
        .left(0)
        .top(top - 14)
        .w(width * 0.55)
        .h(22)
        .bg(HILLS)
        .rounded(40),
      div()
        .absolute()
        .left(width * 0.4)
        .top(top - 20)
        .w(width * 0.7)
        .h(28)
        .bg(HILLS)
        .rounded(40),
    ];
    TERRACES.forEach((color, index) => {
      const y = top + index * band;
      scenery.push(div().absolute().left(0).top(y).w_full().h(band).bg(color));
      scenery.push(
        div()
          .absolute()
          .left(0)
          .top(y + band - 3)
          .w_full()
          .h(3)
          .bg(LIP),
      );
      // Rice in rows, offset a little on each step.
      for (let x = GRANARY_X + 12 + (index % 2) * 9; x < width; x += 18)
        scenery.push(
          div()
            .absolute()
            .left(x)
            .top(y + band / 2 - 3)
            .w(2)
            .h(7)
            .bg(LIP)
            .opacity(0.55),
        );
    });
    return scenery;
  }

  /** The granary on its stilts at the left, its sacks in the door, and Tompel on the roof. */
  granary() {
    const { height } = this.size;
    const now = Date.now();
    const sacks = this.field?.sacks ?? 3;
    const pose =
      this.state === "over"
        ? "grumpy"
        : this.face && now < this.face.until
          ? this.face.pose
          : this.state === "playing"
            ? "alert"
            : "happy";
    const floor = height * 0.5;
    const roofRows = Array.from({ length: 6 }, (_, row) =>
      div()
        .absolute()
        .left(30 - row * 6)
        .top(floor - 60 + row * 6)
        .w(16 + row * 12)
        .h(6)
        .bg(THATCH),
    );
    return div()
      .absolute()
      .left(0)
      .top(0)
      .w(GRANARY_X)
      .h_full()
      .children(roofRows)
      .child(
        div()
          .absolute()
          .left(8)
          .top(floor - 24)
          .w(60)
          .h(34)
          .bg(WOOD),
      )
      .child(
        div()
          .absolute()
          .left(26)
          .top(floor - 16)
          .w(24)
          .h(26)
          .bg("#3b2a1e"),
      )
      .children(
        Array.from({ length: sacks }, (_, index) =>
          div()
            .absolute()
            .left(27 + (index % 2) * 11)
            .top(floor - 3 - Math.floor(index / 2) * 10)
            .w(10)
            .h(10)
            .bg(SACK),
        ),
      )
      .children(
        [12, 62].map((x) =>
          div()
            .absolute()
            .left(x)
            .top(floor + 10)
            .w(4)
            .h(30)
            .bg(WOOD),
        ),
      )
      .child(
        div()
          .absolute()
          .left(18)
          .top(floor - 104)
          .child(tompelImage(pose, 40, true)),
      );
  }

  /** A pest: its drawing, and its word above it with the typed letters filled in. */
  pest(pest, palette) {
    const field = this.field;
    const { columns, rows } = sizeOf(pest.kind);
    const frame = Math.floor((field.clock - pest.born) / (pest.kind === "crow" ? 160 : 260)) % 2;
    const leaving = Boolean(pest.leaving);
    const fade = leaving ? Math.max(0, 1 - (field.clock - pest.leftAt) / LEAVING) : 1;
    const top = Math.round(pest.y + pest.lane);
    const targeted = field.target === pest.id;
    let element = div()
      .absolute()
      .left(Math.round(pest.x))
      .top(top)
      .w(columns * CELL)
      .h(rows * CELL)
      .opacity(fade)
      .child(sprite(pest.kind, frame, leaving));
    if (pest.leaving === "stole")
      element = element.child(div().absolute().left(-6).top(-8).w(10).h(10).bg(SACK));
    if (leaving) return [element];
    const label = div()
      .absolute()
      .left(Math.round(pest.x))
      .top(top - 24)
      .h(20)
      .px(4)
      .flex()
      .items_center()
      .bg(palette.popover)
      .border(1)
      .border_color(targeted ? accentLine() : palette.border)
      .child(
        div()
          .bg(palette.accent)
          .text_color(palette.accent_foreground)
          .child(pest.word.slice(0, pest.typed)),
      )
      .child(div().text_color(palette.foreground).child(pest.word.slice(pest.typed)));
    return [element, label];
  }

  render(cx) {
    const palette = colors();
    const field = this.field;
    let scene = div()
      .id("harvest")
      .size_full()
      .relative()
      .overflow_hidden()
      .track_focus(this.focus)
      .on_key_down((event, cx) => this.key(event, cx))
      .on_mouse_down("left", () => this.focus.focus())
      .on_size_change((size, cx) => {
        this.size = size;
        if (this.field) {
          this.field.width = size.width;
          this.field.height = size.height;
        }
        cx.notify();
      })
      .children(this.landscape())
      .child(this.granary());
    if (field && this.state === "playing") {
      scene = scene.children(field.pests.flatMap((pest) => this.pest(pest, palette)));
      // The wave's name, while it waits to begin.
      if (field.spawned === 0 && field.spawnIn > 0 && field.spawnIn <= WAVE_PAUSE)
        scene = scene.child(
          div()
            .absolute()
            .left(0)
            .top(0)
            .size_full()
            .flex()
            .items_center()
            .justify_center()
            .child(
              div()
                .px(10)
                .py(4)
                .bg(palette.popover)
                .border(1)
                .border_color(palette.border)
                .text_color(palette.foreground)
                .child(`Wave ${field.wave.number}`),
            ),
        );
    }
    if (this.state !== "playing")
      scene = scene.child(
        div()
          .absolute()
          .left(0)
          .top(0)
          .size_full()
          .flex()
          .items_center()
          .justify_center()
          .child(this.card(palette)),
      );
    const status =
      this.state === "playing"
        ? `${field.score} · wave ${field.wave.number} · ${"•".repeat(field.sacks)}`
        : best("harvest")
          ? `Best ${best("harvest")}`
          : "";
    return gameFrame("harvest", status, scene);
  }

  /** The card over the field before a round and after it. */
  card(palette) {
    const field = this.field;
    const over = this.state === "over";
    const lines = over
      ? [
          `Wave ${field.wave.number} · ${field.shooed} shooed · ${Math.round(accuracy(field) * 100)}% right`,
          this.why,
          this.record ? "A new best." : `Best: ${best("harvest")}`,
        ]
      : [
          "Type the word on a pest to shoo it off.",
          "Backspace starts a word over.",
          "Keep three sacks of rice in the granary.",
        ];
    return div()
      .flex()
      .flex_col()
      .items_center()
      .gap(8)
      .px(20)
      .py(14)
      .bg(palette.popover)
      .border(1)
      .border_color(palette.border)
      .text_color(palette.foreground)
      .child(
        div()
          .text_size(BIG)
          .line_height("36px")
          .child(over ? `${field.score} points` : "Harvest Watch"),
      )
      .children(lines.filter(Boolean).map((line) => div().text_color(palette.muted).child(line)))
      .child(
        button("harvest-go", over ? "Again" : "Start", (_event, cx) => this.start(cx), {
          primary: true,
        }),
      );
  }
}
