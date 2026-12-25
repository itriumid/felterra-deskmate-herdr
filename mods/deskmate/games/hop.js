// Rooftop Hop: Tompel hops across the village roofs at dusk, between bamboo poles. Click (or
// press Space) to hop. Every pole he clears lights a firefly. The game only ticks while it's
// being played; standing still it costs nothing.

import { div } from "gpui-kit";
import { checking } from "herdr";
import { colors, button, tompelImage, best, keepBest, BIG } from "../kit.js";
import { gameFrame } from "./frame.js";

const SKY = ["#3b2f4a", "#4a3554", "#5e3d5e", "#7a4864", "#9c5468", "#c46475", "#f58c9d"];
const GRAVITY = 0.0015; // px per ms²
const HOP = -0.43; // px per ms
const SPEED = 0.13; // px per ms
const GAP = 112;
const POLE = 24;
const EVERY = 1500;
const SIZE = 30;
const PLAYER_X = 70;

export default class Hop {
  init(_properties, cx) {
    this.state = "ready";
    this.record = false; // the last round beat the best
    this.size = { width: 400, height: 330 };
    this.focus = cx.focus_handle();
    this.reset();
  }

  reset() {
    this.y = 120;
    this.velocity = 0;
    this.poles = [];
    this.score = 0;
    this.spawnIn = 600;
  }

  start(cx) {
    this.reset();
    this.state = "playing";
    this.last = Date.now();
    this.velocity = HOP;
    this.focus.focus();
    if (checking()) return;
    this.task?.cancel?.();
    this.task = cx.timer.every(33, (cx) => this.step(cx));
  }

  hop(cx) {
    if (this.state === "playing") this.velocity = HOP;
    else this.start(cx);
  }

  step(cx) {
    if (this.state !== "playing") return;
    const now = Date.now();
    const elapsed = Math.min(50, now - this.last);
    this.last = now;
    const { width, height } = this.size;
    const ground = height - 26;
    this.velocity += GRAVITY * elapsed;
    this.y += this.velocity * elapsed;
    this.spawnIn -= elapsed;
    if (this.spawnIn <= 0) {
      this.spawnIn = EVERY;
      const top = 30 + Math.random() * (ground - GAP - 60);
      this.poles.push({ x: width, top, scored: false });
    }
    for (const pole of this.poles) {
      pole.x -= SPEED * elapsed;
      if (!pole.scored && pole.x + POLE < PLAYER_X) {
        pole.scored = true;
        this.score++;
      }
    }
    this.poles = this.poles.filter((pole) => pole.x > -POLE);
    const hit =
      this.y < 0 ||
      this.y + SIZE > ground ||
      this.poles.some(
        (pole) =>
          PLAYER_X + SIZE - 6 > pole.x &&
          PLAYER_X + 6 < pole.x + POLE &&
          (this.y + 4 < pole.top || this.y + SIZE - 4 > pole.top + GAP),
      );
    if (hit) {
      this.state = "over";
      this.record = keepBest("hop", this.score);
      this.task?.cancel?.();
    }
    cx.notify();
  }

  bamboo(x, top, height, id) {
    const palette = colors();
    const joints = [];
    for (let y = 18; y < height - 4; y += 26)
      joints.push(div().absolute().left(0).top(y).w_full().h(3).bg("#5f8a57"));
    return div()
      .id(id)
      .absolute()
      .left(Math.round(x))
      .top(Math.round(top))
      .w(POLE)
      .h(Math.max(0, Math.round(height)))
      .bg("#8fbf84")
      .border_l(3)
      .border_color("#b9dcae")
      .children(joints);
  }

  render(_cx) {
    const palette = colors();
    const { width, height } = this.size;
    const ground = height - 26;
    const band = Math.ceil(height / SKY.length);
    const scene = div()
      .id("hop")
      .size_full()
      .relative()
      .overflow_hidden()
      .track_focus(this.focus)
      .on_key_down((event, cx) => {
        if (event.keystroke === "space" || event.keystroke === "up") this.hop(cx);
      })
      .on_mouse_down("left", (_event, cx) => {
        if (this.state === "playing") this.hop(cx);
      })
      .on_size_change((size, cx) => {
        this.size = size;
        cx.notify();
      })
      .children(
        SKY.map((color, index) =>
          div()
            .absolute()
            .left(0)
            .top(index * band)
            .w_full()
            .h(band + 1)
            .bg(color),
        ),
      )
      // Roofs along the bottom.
      .children(
        [0, 70, 130, 210, 270, 350].map((x, index) =>
          div()
            .absolute()
            .left(x)
            .top(ground - 18 - (index % 3) * 10)
            .w(70)
            .h(60)
            .bg("#241f26"),
        ),
      )
      .child(div().absolute().left(0).top(ground).w_full().h(26).bg("#1b171c"))
      .children(
        this.poles.flatMap((pole, index) => [
          this.bamboo(pole.x, 0, pole.top, `pt-${index}`),
          this.bamboo(pole.x, pole.top + GAP, ground - pole.top - GAP, `pb-${index}`),
        ]),
      )
      .child(
        div()
          .absolute()
          .left(PLAYER_X - 4)
          .top(Math.round(this.y) - 4)
          .child(
            tompelImage(
              this.state === "over" ? "grumpy" : this.velocity < 0 ? "happy" : "alert",
              SIZE + 8,
              true,
            ),
          ),
      )
      .when(this.state !== "playing", (element) =>
        element.child(
          div()
            .absolute()
            .size_full()
            .flex()
            .flex_col()
            .items_center()
            .justify_center()
            .gap(10)
            .text_color("#f2f2f2")
            .child(
              div()
                .text_size(BIG)
                .line_height("36px")
                .child(this.state === "over" ? `${this.score} fireflies` : "Rooftop Hop"),
            )
            .child(
              div().child(
                this.state === "over"
                  ? this.record
                    ? "A new best. The village saw."
                    : `Best: ${best("hop")}`
                  : "Click or press Space to hop.",
              ),
            )
            .child(
              button(
                "hop-go",
                this.state === "over" ? "Again" : "Start",
                (_event, cx) => this.start(cx),
                { primary: true },
              ),
            ),
        ),
      );
    return gameFrame(
      "hop",
      this.state === "playing" ? `${this.score}` : best("hop") ? `Best ${best("hop")}` : "",
      scene,
    );
  }
}
