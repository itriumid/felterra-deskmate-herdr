// Rooftop Hop: Tompel hops across the village roofs at dusk, between bamboo poles. Click (or
// press Space) to hop. Every pole he clears lights a firefly. The game only ticks while it's
// being played; standing still it costs nothing.

import { div } from "gpui-kit";
import { checking } from "herdr";
import { colors, button, tompelImage, BIG } from "../kit.js";
import { gameFrame } from "./frame.js";

const SKY = ["#3b2f4a", "#4a3554", "#5e3d5e", "#7a4864", "#9c5468", "#c46475", "#f58c9d"];
const GRAVITY = 0.0015; // px per ms²
const HOP = -0.43; // px per ms
const SPEED = 0.13; // px per ms
const GAP = 112;
const POLE = 24;
const EVERY = 1500;
const SIZE = 30;
const X = 70;

export default class Hop {
  init(_p, cx) {
    this.state = "ready";
    this.best = 0;
    this.size = { width: 400, height: 330 };
    this.focus = cx.focus_handle();
    this.reset();
  }

  reset() {
    this.y = 120;
    this.vy = 0;
    this.poles = [];
    this.score = 0;
    this.spawnIn = 600;
  }

  start(cx) {
    this.reset();
    this.state = "playing";
    this.last = Date.now();
    this.vy = HOP;
    this.focus.focus();
    if (checking()) return;
    this.task?.cancel?.();
    this.task = cx.timer.every(33, (cx) => this.step(cx));
  }

  hop(cx) {
    if (this.state === "playing") this.vy = HOP;
    else this.start(cx);
  }

  step(cx) {
    if (this.state !== "playing") return;
    const now = Date.now();
    const dt = Math.min(50, now - this.last);
    this.last = now;
    const { width, height } = this.size;
    const ground = height - 26;
    this.vy += GRAVITY * dt;
    this.y += this.vy * dt;
    this.spawnIn -= dt;
    if (this.spawnIn <= 0) {
      this.spawnIn = EVERY;
      const top = 30 + Math.random() * (ground - GAP - 60);
      this.poles.push({ x: width, top, scored: false });
    }
    for (const p of this.poles) {
      p.x -= SPEED * dt;
      if (!p.scored && p.x + POLE < X) {
        p.scored = true;
        this.score++;
      }
    }
    this.poles = this.poles.filter((p) => p.x > -POLE);
    const hit =
      this.y < 0 ||
      this.y + SIZE > ground ||
      this.poles.some(
        (p) =>
          X + SIZE - 6 > p.x &&
          X + 6 < p.x + POLE &&
          (this.y + 4 < p.top || this.y + SIZE - 4 > p.top + GAP),
      );
    if (hit) {
      this.state = "over";
      this.best = Math.max(this.best, this.score);
      this.task?.cancel?.();
    }
    cx.notify();
  }

  bamboo(x, top, h, id) {
    const t = colors();
    const joints = [];
    for (let y = 18; y < h - 4; y += 26)
      joints.push(div().absolute().left(0).top(y).w_full().h(3).bg("#5f8a57"));
    return div()
      .id(id)
      .absolute()
      .left(Math.round(x))
      .top(Math.round(top))
      .w(POLE)
      .h(Math.max(0, Math.round(h)))
      .bg("#8fbf84")
      .border_l(3)
      .border_color("#b9dcae")
      .children(joints);
  }

  render(_cx) {
    const t = colors();
    const { width, height } = this.size;
    const ground = height - 26;
    const band = Math.ceil(height / SKY.length);
    const scene = div()
      .id("hop")
      .size_full()
      .relative()
      .overflow_hidden()
      .track_focus(this.focus)
      .on_key_down((e, cx) => {
        if (e.keystroke === "space" || e.keystroke === "up") this.hop(cx);
      })
      .on_mouse_down("left", (_e, cx) => {
        if (this.state === "playing") this.hop(cx);
      })
      .on_size_change((s, cx) => {
        this.size = s;
        cx.notify();
      })
      .children(
        SKY.map((c, i) =>
          div()
            .absolute()
            .left(0)
            .top(i * band)
            .w_full()
            .h(band + 1)
            .bg(c),
        ),
      )
      // Roofs along the bottom.
      .children(
        [0, 70, 130, 210, 270, 350].map((x, i) =>
          div()
            .absolute()
            .left(x)
            .top(ground - 18 - (i % 3) * 10)
            .w(70)
            .h(60)
            .bg("#241f26"),
        ),
      )
      .child(div().absolute().left(0).top(ground).w_full().h(26).bg("#1b171c"))
      .children(
        this.poles.flatMap((p, i) => [
          this.bamboo(p.x, 0, p.top, `pt-${i}`),
          this.bamboo(p.x, p.top + GAP, ground - p.top - GAP, `pb-${i}`),
        ]),
      )
      .child(
        div()
          .absolute()
          .left(X - 4)
          .top(Math.round(this.y) - 4)
          .child(
            tompelImage(
              this.state === "over" ? "grumpy" : this.vy < 0 ? "happy" : "alert",
              SIZE + 8,
              true,
            ),
          ),
      )
      .when(this.state !== "playing", (el) =>
        el.child(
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
                  ? this.score >= this.best && this.score > 0
                    ? "A new best. The village saw."
                    : `Best: ${this.best}`
                  : "Click or press Space to hop.",
              ),
            )
            .child(
              button(
                "hop-go",
                this.state === "over" ? "Again" : "Start",
                (_e, cx) => this.start(cx),
                { primary: true },
              ),
            ),
        ),
      );
    return gameFrame(
      "hop",
      this.state === "playing" ? `${this.score}` : this.best ? `Best ${this.best}` : "",
      scene,
    );
  }
}
