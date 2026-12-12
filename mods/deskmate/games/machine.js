// The Elder's Machine, a pinball table. The Great Tiger of Cisewu's statue is the big bumper
// (and, as in the village, his surprised face is the carver's fault), two lanterns hang either
// side, and the shrine at the top lights a letter of T-O-M-P-E-L each time the ball reaches it:
// spell his name for a bonus. Three balls.
//
// Flippers: Z and / (or Left and Right), or press the left or right half of the table. Space
// launches. The table only ticks while a ball is in play.
//
// Everything is drawn in whole pixels: slanted pieces are rows of small squares, the way a
// pixel-art machine would be.

import { div } from "gpui-kit";
import { checking } from "herdr";
import { colors, button, BIG, onDeep, accentLine } from "../kit.js";
import { gameFrame } from "./frame.js";

const W = 340;
const H = 520;
const R = 7;
const GRAVITY = 0.0011;
const STEP = 4; // physics substeps per frame
const FLIP = { length: 58, rest: 0.5, up: -0.45, speed: 0.018 };
const LEFT = { x: 104, y: 462 };
const RIGHT = { x: 236, y: 462 };
const BUMPERS = [
  { x: 170, y: 190, r: 30, name: "the Great Tiger", score: 250, kind: "tiger" },
  { x: 92, y: 270, r: 18, name: "lantern", score: 100, kind: "lantern" },
  { x: 248, y: 270, r: 18, name: "lantern", score: 100, kind: "lantern" },
];
// Fixed walls as segments: the slopes that lead to the flippers, and the top corners.
const WALLS = [
  [0, 380, LEFT.x - 4, LEFT.y - 8],
  [W, 380, RIGHT.x + 4, RIGHT.y - 8],
  [0, 60, 60, 0],
  [W, 60, W - 60, 0],
];
const SHRINE = { x: 170, y: 52, w: 60, h: 14 };
const NAME = "TOMPEL";

function closest(px, py, ax, ay, bx, by) {
  const [dx, dy] = [bx - ax, by - ay];
  const k = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return [ax + k * dx, ay + k * dy];
}

export default class Machine {
  init(_p, cx) {
    this.focus = cx.focus_handle();
    this.best = 0;
    this.newGame();
  }

  newGame() {
    this.balls = 3;
    this.score = 0;
    this.letters = 0;
    this.ball = null;
    this.left = FLIP.rest;
    this.right = FLIP.rest;
    this.held = { left: false, right: false };
    this.state = "ready"; // ready | playing | over
    this.flash = null;
  }

  launch(cx) {
    if (this.state === "over") this.newGame();
    if (this.ball) return;
    this.state = "playing";
    this.ball = {
      x: 170 + (Math.random() * 60 - 30),
      y: 90,
      vx: Math.random() * 0.2 - 0.1,
      vy: 0.05,
    };
    this.last = Date.now();
    this.focus.focus();
    if (checking()) return;
    this.task?.cancel?.();
    this.task = cx.timer.every(16, (cx) => this.frame(cx));
  }

  flipper(side) {
    const p = side === "left" ? LEFT : RIGHT;
    const a = side === "left" ? this.left : this.right;
    const dir = side === "left" ? 1 : -1;
    return [p.x, p.y, p.x + dir * Math.cos(a) * FLIP.length, p.y + Math.sin(a) * FLIP.length];
  }

  bounce(b, nx, ny, e, kick = 0) {
    const dot = b.vx * nx + b.vy * ny;
    if (dot < 0) {
      b.vx -= (1 + e) * dot * nx;
      b.vy -= (1 + e) * dot * ny;
    }
    b.vx += nx * kick;
    b.vy += ny * kick;
  }

  collideSegment(b, seg, e, kick = 0) {
    const [cx, cy] = closest(b.x, b.y, ...seg);
    const [dx, dy] = [b.x - cx, b.y - cy];
    const d = Math.hypot(dx, dy);
    if (d >= R || d === 0) return false;
    const [nx, ny] = [dx / d, dy / d];
    b.x = cx + nx * R;
    b.y = cy + ny * R;
    this.bounce(b, nx, ny, e, kick);
    return true;
  }

  frame(cx) {
    if (this.state !== "playing" || !this.ball) return;
    const now = Date.now();
    const dt = Math.min(32, now - this.last) / STEP;
    this.last = now;
    for (let s = 0; s < STEP; s++) this.physics(dt);
    if (this.flash && now > this.flash.until) this.flash = null;
    cx.notify();
  }

  physics(dt) {
    const b = this.ball;
    if (!b) return;
    // Flippers swing toward where the keys hold them; moving up, they kick.
    const swing = (now, held) =>
      held ? Math.max(FLIP.up, now - FLIP.speed * dt) : Math.min(FLIP.rest, now + FLIP.speed * dt);
    const [wasL, wasR] = [this.left, this.right];
    this.left = swing(this.left, this.held.left);
    this.right = swing(this.right, this.held.right);
    b.vy += GRAVITY * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    const speed = Math.hypot(b.vx, b.vy);
    if (speed > 1.1) {
      b.vx *= 1.1 / speed;
      b.vy *= 1.1 / speed;
    }
    // Side walls and top.
    if (b.x < R) {
      b.x = R;
      b.vx = Math.abs(b.vx) * 0.8;
    }
    if (b.x > W - R) {
      b.x = W - R;
      b.vx = -Math.abs(b.vx) * 0.8;
    }
    if (b.y < R) {
      b.y = R;
      b.vy = Math.abs(b.vy) * 0.8;
    }
    for (const seg of WALLS) this.collideSegment(b, seg, 0.5);
    this.collideSegment(b, this.flipper("left"), 0.4, this.left < wasL ? 0.55 : 0);
    this.collideSegment(b, this.flipper("right"), 0.4, this.right < wasR ? 0.55 : 0);
    for (const bump of BUMPERS) {
      const [dx, dy] = [b.x - bump.x, b.y - bump.y];
      const d = Math.hypot(dx, dy);
      if (d < bump.r + R && d > 0) {
        const [nx, ny] = [dx / d, dy / d];
        b.x = bump.x + nx * (bump.r + R);
        b.y = bump.y + ny * (bump.r + R);
        this.bounce(b, nx, ny, 0.9, 0.18);
        this.score += bump.score;
        this.flash = { kind: bump.kind, x: bump.x, until: Date.now() + 160 };
      }
    }
    // The shrine: a letter of his name each time the ball rises into it.
    const inShrine =
      Math.abs(b.x - SHRINE.x) < SHRINE.w / 2 && b.y < SHRINE.y + SHRINE.h && b.vy < 0;
    if (inShrine && !this.wasInShrine) {
      this.letters++;
      this.score += 50;
      if (this.letters === NAME.length) {
        this.score += 2000;
        this.letters = 0;
        this.flash = { kind: "name", until: Date.now() + 1500 };
      }
    }
    this.wasInShrine = inShrine;
    // The drain.
    if (b.y > H + R) {
      this.ball = null;
      this.balls--;
      this.task?.cancel?.();
      if (this.balls <= 0) {
        this.state = "over";
        this.best = Math.max(this.best, this.score);
      } else this.state = "ready";
    }
  }

  /** A slanted piece as a row of small squares. */
  pixels(seg, size, color, id) {
    const [ax, ay, bx, by] = seg;
    const n = Math.max(2, Math.ceil(Math.hypot(bx - ax, by - ay) / (size - 1)));
    const out = [];
    for (let i = 0; i <= n; i++) {
      const [x, y] = [ax + ((bx - ax) * i) / n, ay + ((by - ay) * i) / n];
      out.push(
        div()
          .absolute()
          .left(Math.round(x - size / 2))
          .top(Math.round(y - size / 2))
          .w(size)
          .h(size)
          .bg(color)
          .id(`${id}-${i}`),
      );
    }
    return out;
  }

  render(_cx) {
    const t = colors();
    const lit = (kind) => this.flash?.kind === kind;
    const press = (side, down) => (_e, cx) => {
      this.held[side] = down;
      cx.notify();
    };
    const key = (down) => (e, cx) => {
      const k = e.keystroke;
      if (["z", "left", "shift"].includes(k)) this.held.left = down;
      if (["/", "right"].includes(k)) this.held.right = down;
      if (down && (k === "space" || k === "enter")) this.launch(cx);
      cx.notify();
    };
    const bumpers = BUMPERS.map((b, i) =>
      div()
        .id(`bumper-${i}`)
        .absolute()
        .left(b.x - b.r)
        .top(b.y - b.r)
        .w(b.r * 2)
        .h(b.r * 2)
        .rounded(b.r)
        .border(3)
        .border_color(
          lit(b.kind) && Math.abs((this.flash?.x ?? -1) - b.x) < 1 ? t.foreground : accentLine(),
        )
        .bg(b.kind === "tiger" ? t.ansi3 : t.ansi1)
        .flex()
        .items_center()
        .justify_center()
        .text_color(onDeep())
        .tooltip(b.name)
        .child(b.kind === "tiger" ? "o_O" : ""),
    );
    // Lit letters fill with the accent (its own text color on it); the rest stay muted text.
    const name = NAME.split("").map((c, i) => {
      const lit = i < this.letters;
      return div()
        .w(14)
        .flex()
        .justify_center()
        .bg(lit ? t.accent : "#00000000")
        .text_color(lit ? t.accent_foreground : t.muted)
        .child(c);
    });
    const table = div()
      .id("machine")
      .relative()
      .w(W)
      .h(H)
      .bg(t.canvas)
      .overflow_hidden()
      .track_focus(this.focus)
      .on_key_down(key(true))
      .on_key_up(key(false))
      .child(
        div()
          .id("half-left")
          .absolute()
          .left(0)
          .top(0)
          .w(W / 2)
          .h(H)
          .on_mouse_down("left", press("left", true))
          .on_mouse_up("left", press("left", false)),
      )
      .child(
        div()
          .id("half-right")
          .absolute()
          .left(W / 2)
          .top(0)
          .w(W / 2)
          .h(H)
          .on_mouse_down("left", press("right", true))
          .on_mouse_up("left", press("right", false)),
      )
      // The shrine and his name.
      .child(
        div()
          .absolute()
          .left(SHRINE.x - SHRINE.w / 2)
          .top(SHRINE.y)
          .w(SHRINE.w)
          .h(SHRINE.h)
          .bg(lit("name") ? t.accent : t.raised)
          .border(2)
          .border_color(t.accent),
      )
      .child(
        div()
          .absolute()
          .left(SHRINE.x - 30)
          .top(SHRINE.y - 18)
          .flex()
          .children(name),
      )
      .children(bumpers)
      .children(WALLS.flatMap((w, i) => this.pixels(w, 6, t.border, `wall-${i}`)))
      .children(this.pixels(this.flipper("left"), 8, t.accent, "flip-l"))
      .children(this.pixels(this.flipper("right"), 8, t.accent, "flip-r"))
      // The drain's dams, either side of the gap.
      .child(
        div()
          .absolute()
          .left(LEFT.x - 10)
          .top(H - 14)
          .w(10)
          .h(14)
          .bg(t.border),
      )
      .child(
        div()
          .absolute()
          .left(RIGHT.x)
          .top(H - 14)
          .w(10)
          .h(14)
          .bg(t.border),
      )
      .when(Boolean(this.ball), (el) =>
        el.child(
          div()
            .absolute()
            .left(Math.round(this.ball.x - R))
            .top(Math.round(this.ball.y - R))
            .w(R * 2)
            .h(R * 2)
            .bg(t.foreground)
            .rounded(R),
        ),
      )
      .when(this.state !== "playing", (el) =>
        el.child(
          div()
            .absolute()
            .left(0)
            .top(300)
            .w_full()
            .flex()
            .flex_col()
            .items_center()
            .gap(8)
            .child(
              div()
                .text_size(BIG)
                .line_height("36px")
                .child(
                  this.state === "over"
                    ? `${this.score}`
                    : this.balls < 3
                      ? `${this.balls} balls left`
                      : "The Elder's Machine",
                ),
            )
            .child(
              div()
                .text_color(t.muted)
                .child(
                  this.state === "over" ? `Best: ${this.best}` : "Z and / flip. Space launches.",
                ),
            )
            .child(
              button(
                "machine-go",
                this.state === "over" ? "Play again" : "Launch",
                (_e, cx) => this.launch(cx),
                { primary: true },
              ),
            ),
        ),
      );
    return gameFrame(
      "machine",
      `${this.score} · ${"•".repeat(Math.max(0, this.balls))}`,
      div().size_full().flex().justify_center().bg(t.canvas).child(table),
    );
  }
}
