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
import { colors, button, best, keepBest, sprite, BIG, accentLine } from "../kit.js";
import { gameFrame } from "./frame.js";
import { TIGER, TIGER_HIT, TIGER_COLORS, LANTERN, LANTERN_COLORS, LANTERN_LIT } from "./art.js";

const WIDTH = 340;
const HEIGHT = 520;
const RADIUS = 7;
const GRAVITY = 0.0011;
const STEP = 4; // physics substeps per frame
const FLIP = { length: 58, rest: 0.5, up: -0.45, speed: 0.018 };
const LEFT = { x: 104, y: 462 };
const RIGHT = { x: 236, y: 462 };
const BUMPERS = [
  { x: 170, y: 190, radius: 30, name: "the Great Tiger", score: 250, kind: "tiger" },
  { x: 92, y: 270, radius: 18, name: "lantern", score: 100, kind: "lantern" },
  { x: 248, y: 270, radius: 18, name: "lantern", score: 100, kind: "lantern" },
];
// Fixed walls as segments: the slopes that lead to the flippers, and the top corners.
const WALLS = [
  [0, 380, LEFT.x - 4, LEFT.y - 8],
  [WIDTH, 380, RIGHT.x + 4, RIGHT.y - 8],
  [0, 60, 60, 0],
  [WIDTH, 60, WIDTH - 60, 0],
];
const SHRINE = { x: 170, y: 52, width: 60, height: 14 };
const CELL = 3; // px a cell of the bumpers' drawings takes; each is as wide as its bumper
const NAME = "TOMPEL";
const LETTER = 14; // px each letter of his name gets

function closest(pointX, pointY, startX, startY, endX, endY) {
  const [dx, dy] = [endX - startX, endY - startY];
  const share = Math.max(
    0,
    Math.min(1, ((pointX - startX) * dx + (pointY - startY) * dy) / (dx * dx + dy * dy)),
  );
  return [startX + share * dx, startY + share * dy];
}

export default class Machine {
  init(_properties, cx) {
    this.focus = cx.focus_handle();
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
      velocityX: Math.random() * 0.2 - 0.1,
      velocityY: 0.05,
    };
    this.last = Date.now();
    this.focus.focus();
    if (checking()) return;
    this.task?.cancel?.();
    this.task = cx.timer.every(16, (cx) => this.frame(cx));
  }

  flipper(side) {
    const pivot = side === "left" ? LEFT : RIGHT;
    const angle = side === "left" ? this.left : this.right;
    const direction = side === "left" ? 1 : -1;
    return [
      pivot.x,
      pivot.y,
      pivot.x + direction * Math.cos(angle) * FLIP.length,
      pivot.y + Math.sin(angle) * FLIP.length,
    ];
  }

  bounce(ball, normalX, normalY, elasticity, kick = 0) {
    const dot = ball.velocityX * normalX + ball.velocityY * normalY;
    if (dot < 0) {
      ball.velocityX -= (1 + elasticity) * dot * normalX;
      ball.velocityY -= (1 + elasticity) * dot * normalY;
    }
    ball.velocityX += normalX * kick;
    ball.velocityY += normalY * kick;
  }

  collideSegment(ball, segment, elasticity, kick = 0) {
    const [nearestX, nearestY] = closest(ball.x, ball.y, ...segment);
    const [dx, dy] = [ball.x - nearestX, ball.y - nearestY];
    const distance = Math.hypot(dx, dy);
    if (distance >= RADIUS || distance === 0) return false;
    const [normalX, normalY] = [dx / distance, dy / distance];
    ball.x = nearestX + normalX * RADIUS;
    ball.y = nearestY + normalY * RADIUS;
    this.bounce(ball, normalX, normalY, elasticity, kick);
    return true;
  }

  frame(cx) {
    if (this.state !== "playing" || !this.ball) return;
    const now = Date.now();
    const timeStep = Math.min(32, now - this.last) / STEP;
    this.last = now;
    for (let substep = 0; substep < STEP; substep++) this.physics(timeStep);
    if (this.flash && now > this.flash.until) this.flash = null;
    cx.notify();
  }

  physics(timeStep) {
    const ball = this.ball;
    if (!ball) return;
    // Flippers swing toward where the keys hold them; moving up, they kick.
    const swing = (now, held) =>
      held
        ? Math.max(FLIP.up, now - FLIP.speed * timeStep)
        : Math.min(FLIP.rest, now + FLIP.speed * timeStep);
    const [wasL, wasR] = [this.left, this.right];
    this.left = swing(this.left, this.held.left);
    this.right = swing(this.right, this.held.right);
    ball.velocityY += GRAVITY * timeStep;
    ball.x += ball.velocityX * timeStep;
    ball.y += ball.velocityY * timeStep;
    const speed = Math.hypot(ball.velocityX, ball.velocityY);
    if (speed > 1.1) {
      ball.velocityX *= 1.1 / speed;
      ball.velocityY *= 1.1 / speed;
    }
    // Side walls and top.
    if (ball.x < RADIUS) {
      ball.x = RADIUS;
      ball.velocityX = Math.abs(ball.velocityX) * 0.8;
    }
    if (ball.x > WIDTH - RADIUS) {
      ball.x = WIDTH - RADIUS;
      ball.velocityX = -Math.abs(ball.velocityX) * 0.8;
    }
    if (ball.y < RADIUS) {
      ball.y = RADIUS;
      ball.velocityY = Math.abs(ball.velocityY) * 0.8;
    }
    for (const segment of WALLS) this.collideSegment(ball, segment, 0.5);
    this.collideSegment(ball, this.flipper("left"), 0.4, this.left < wasL ? 0.55 : 0);
    this.collideSegment(ball, this.flipper("right"), 0.4, this.right < wasR ? 0.55 : 0);
    for (const bump of BUMPERS) {
      const [dx, dy] = [ball.x - bump.x, ball.y - bump.y];
      const distance = Math.hypot(dx, dy);
      if (distance < bump.radius + RADIUS && distance > 0) {
        const [normalX, normalY] = [dx / distance, dy / distance];
        ball.x = bump.x + normalX * (bump.radius + RADIUS);
        ball.y = bump.y + normalY * (bump.radius + RADIUS);
        this.bounce(ball, normalX, normalY, 0.9, 0.18);
        this.score += bump.score;
        this.flash = { kind: bump.kind, x: bump.x, until: Date.now() + 160 };
      }
    }
    // The shrine: a letter of his name each time the ball rises into it.
    const inShrine =
      Math.abs(ball.x - SHRINE.x) < SHRINE.width / 2 &&
      ball.y < SHRINE.y + SHRINE.height &&
      ball.velocityY < 0;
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
    if (ball.y > HEIGHT + RADIUS) {
      this.ball = null;
      this.balls--;
      this.task?.cancel?.();
      if (this.balls <= 0) {
        this.state = "over";
        keepBest("machine", this.score);
      } else this.state = "ready";
    }
  }

  /** A slanted piece as a row of small squares. */
  pixels(segment, size, color, id) {
    const [startX, startY, endX, endY] = segment;
    const steps = Math.max(2, Math.ceil(Math.hypot(endX - startX, endY - startY) / (size - 1)));
    const out = [];
    for (let step = 0; step <= steps; step++) {
      const [x, y] = [
        startX + ((endX - startX) * step) / steps,
        startY + ((endY - startY) * step) / steps,
      ];
      out.push(
        div()
          .absolute()
          .left(Math.round(x - size / 2))
          .top(Math.round(y - size / 2))
          .w(size)
          .h(size)
          .bg(color)
          .id(`${id}-${step}`),
      );
    }
    return out;
  }

  render(_cx) {
    const palette = colors();
    const lit = (kind) => this.flash?.kind === kind;
    const press = (side, down) => (_event, cx) => {
      this.held[side] = down;
      cx.notify();
    };
    const key = (down) => (event, cx) => {
      const keystroke = event.keystroke;
      if (["z", "left", "shift"].includes(keystroke)) this.held.left = down;
      if (["/", "right"].includes(keystroke)) this.held.right = down;
      if (down && (keystroke === "space" || keystroke === "enter")) this.launch(cx);
      cx.notify();
    };
    // Hit, the Great Tiger looks more surprised still, and a lantern lights.
    const bumpers = BUMPERS.map((bumper, index) => {
      const hit = lit(bumper.kind) && Math.abs((this.flash?.x ?? -1) - bumper.x) < 1;
      const [rows, tones] =
        bumper.kind === "tiger"
          ? [hit ? TIGER_HIT : TIGER, TIGER_COLORS]
          : [LANTERN, hit ? LANTERN_LIT : LANTERN_COLORS];
      return div()
        .id(`bumper-${index}`)
        .absolute()
        .left(bumper.x - bumper.radius)
        .top(bumper.y - Math.round((rows.length * CELL) / 2))
        .w(rows[0].length * CELL)
        .h(rows.length * CELL)
        .tooltip(bumper.name)
        .children(sprite(rows, tones, CELL));
    });
    // Lit letters fill with the accent (its own text color on it); the rest stay muted text.
    const name = NAME.split("").map((letter, index) => {
      const lit = index < this.letters;
      return div()
        .w(LETTER)
        .flex()
        .justify_center()
        .bg(lit ? palette.accent : "#00000000")
        .text_color(lit ? palette.accent_foreground : palette.muted)
        .child(letter);
    });
    const table = div()
      .id("machine")
      .relative()
      .w(WIDTH)
      .h(HEIGHT)
      .bg(palette.canvas)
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
          .w(WIDTH / 2)
          .h(HEIGHT)
          .on_mouse_down("left", press("left", true))
          .on_mouse_up("left", press("left", false)),
      )
      .child(
        div()
          .id("half-right")
          .absolute()
          .left(WIDTH / 2)
          .top(0)
          .w(WIDTH / 2)
          .h(HEIGHT)
          .on_mouse_down("left", press("right", true))
          .on_mouse_up("left", press("right", false)),
      )
      // The shrine and his name.
      .child(
        div()
          .absolute()
          .left(SHRINE.x - SHRINE.width / 2)
          .top(SHRINE.y)
          .w(SHRINE.width)
          .h(SHRINE.height)
          .bg(lit("name") ? palette.accent : palette.raised)
          .border(2)
          .border_color(accentLine()),
      )
      .child(
        div()
          .absolute()
          .left(SHRINE.x - (NAME.length * LETTER) / 2)
          .top(SHRINE.y - 22)
          .flex()
          .children(name),
      )
      .children(bumpers)
      .children(
        WALLS.flatMap((wall, index) => this.pixels(wall, 6, palette.muted, `wall-${index}`)),
      )
      .children(this.pixels(this.flipper("left"), 8, accentLine(), "flip-l"))
      .children(this.pixels(this.flipper("right"), 8, accentLine(), "flip-r"))
      // The drain's dams, either side of the gap.
      .child(
        div()
          .absolute()
          .left(LEFT.x - 10)
          .top(HEIGHT - 14)
          .w(10)
          .h(14)
          .bg(palette.muted),
      )
      .child(
        div()
          .absolute()
          .left(RIGHT.x)
          .top(HEIGHT - 14)
          .w(10)
          .h(14)
          .bg(palette.muted),
      )
      .when(Boolean(this.ball), (element) =>
        element.child(
          div()
            .absolute()
            .left(Math.round(this.ball.x - RADIUS))
            .top(Math.round(this.ball.y - RADIUS))
            .w(RADIUS * 2)
            .h(RADIUS * 2)
            .bg(palette.foreground)
            .rounded(RADIUS),
        ),
      )
      .when(this.state !== "playing", (element) =>
        element.child(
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
                .text_color(palette.muted)
                .child(
                  this.state === "over"
                    ? `Best: ${best("machine")}`
                    : "Z and / flip. Space launches.",
                ),
            )
            .child(
              button(
                "machine-go",
                this.state === "over" ? "Play again" : "Launch",
                (_event, cx) => this.launch(cx),
                { primary: true },
              ),
            ),
        ),
      );
    return gameFrame(
      "machine",
      `${this.score} · ${"•".repeat(Math.max(0, this.balls))}`,
      div().size_full().flex().justify_center().bg(palette.canvas).child(table),
    );
  }
}
