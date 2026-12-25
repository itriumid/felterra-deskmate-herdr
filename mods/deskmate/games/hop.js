// Rooftop Hop: Tompel hops across the village roofs at dusk, between bamboo poles. Click (or
// press Space) to hop. Every pole he clears lights a firefly in the sky behind him. The game only
// ticks while it's being played; standing still it costs nothing.

import { div } from "gpui-kit";
import { checking } from "herdr";
import { tompelImage, best, keepBest, sprite } from "../kit.js";
import { gameCard, gameFrame, bestSoFar } from "./frame.js";
import { DUSK, HOUSES, ROOF_COLORS, FIREFLY_COLORS } from "./art.js";

const GRAVITY = 0.0015; // px per ms²
const HOP = -0.43; // px per ms
const SPEED = 0.13; // px per ms
const GAP = 112;
const POLE = 24;
const EVERY = 1500;
const SIZE = 30;
const PLAYER_X = 70;
const GROUND = 26; // px of dark ground under the houses
const HOUSE_CELL = 4;
const HOUSE_EVERY = 132; // px from one house to the next
const DRIFT = 0.35; // the village goes by at this share of the poles' speed, being further off
const RIDGE = 44; // px from the ground up to the long house's ridge, where he waits
const SETTING_OFF = (HOUSE_EVERY - 34) / DRIFT; // px along that puts a long house under him
/** Where the firefly for the pole at `index` lights: scattered, but the same each time. */
const lightAt = (index) => ({ x: (index * 0.618 + 0.13) % 1, y: (index * 0.381 + 0.21) % 1 });
const LIGHTS = 40; // the most the sky holds

export default class Hop {
  init(_properties, cx) {
    this.state = "ready";
    this.record = false; // the last round beat the best
    this.size = { width: 400, height: 330 };
    this.focus = cx.focus_handle();
    this.reset();
  }

  reset() {
    this.y = this.roof;
    this.velocity = 0;
    this.poles = [];
    this.score = 0;
    this.travel = SETTING_OFF; // px he's come
    this.spawnIn = 600;
  }

  /** Where he stands on the long house's roof before a round. */
  get roof() {
    return this.size.height - GROUND - RIDGE - SIZE - 4;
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
    const ground = height - GROUND;
    this.travel += SPEED * elapsed;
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

  /** The village going by: tall houses and long ones in turn, standing on the ground. */
  village(width, ground) {
    const offset = this.travel * DRIFT;
    const first = Math.floor(offset / HOUSE_EVERY);
    const count = Math.ceil(width / HOUSE_EVERY) + 1;
    return Array.from({ length: count + 1 }, (_, index) => {
      const house = HOUSES[(first + index) % HOUSES.length];
      return div()
        .absolute()
        .left(Math.round((first + index) * HOUSE_EVERY - offset))
        .top(ground - house.length * HOUSE_CELL)
        .children(sprite(house, ROOF_COLORS, HOUSE_CELL));
    });
  }

  /** The fireflies lit so far, in the upper sky, each a point in its own faint glow. */
  lights(width, height) {
    return Array.from({ length: Math.min(this.score, LIGHTS) }, (_, index) => {
      const { x, y } = lightAt(index);
      return div()
        .absolute()
        .left(Math.round(10 + x * (width - 30)))
        .top(Math.round(8 + y * height * 0.45))
        .w(10)
        .h(10)
        .child(div().absolute().size_full().bg(FIREFLY_COLORS.y).opacity(0.22))
        .child(div().absolute().left(3).top(3).w(4).h(4).bg(FIREFLY_COLORS.y));
    });
  }

  /** Legs out as he rises, gathered as he falls. */
  pose() {
    if (this.state === "ready") return "happy";
    if (this.state === "over") return "grumpy";
    return this.velocity < 0 ? "walk-out" : "walk-in";
  }

  bamboo(x, top, height, id) {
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
    const { width, height } = this.size;
    const ground = height - GROUND;
    const band = Math.ceil(ground / DUSK.length);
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
        DUSK.map((color, index) =>
          div()
            .absolute()
            .left(0)
            .top(index * band)
            .w_full()
            .h(band + 1)
            .bg(color),
        ),
      )
      .children(this.lights(width, height))
      .children(this.village(width, ground))
      .child(div().absolute().left(0).top(ground).w_full().h(GROUND).bg(ROOF_COLORS["#"]))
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
          .top(Math.round(this.state === "ready" ? this.roof : this.y) - 4)
          .child(tompelImage(this.pose(), SIZE + 8, true)),
      )
      .when(this.state !== "playing", (element) =>
        element.child(
          gameCard({
            id: "hop-go",
            heading:
              this.state === "over"
                ? `${this.score} ${this.score === 1 ? "firefly" : "fireflies"} lit`
                : "Rooftop Hop",
            lines:
              this.state === "over"
                ? [this.record ? "A new best. The village saw." : `Best: ${best("hop")}`]
                : ["Click or press Space to hop.", "Every pole you clear lights a firefly."],
            action: this.state === "over" ? "Again" : "Start",
            start: (cx) => this.start(cx),
            high: true,
          }),
        ),
      );
    return gameFrame("hop", this.state === "playing" ? `${this.score}` : bestSoFar("hop"), scene);
  }
}
