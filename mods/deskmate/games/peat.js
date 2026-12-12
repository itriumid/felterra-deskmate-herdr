// Peat Patrol. The forest floor hides smoldering peat. Each patch of ground you uncover says how
// many smoldering patches touch it (its smoke). Right-click (or long press) to dam a drain where
// you think the peat smolders; uncover all the safe ground to win. Your first dig is always safe.

import { div } from "gpui-kit";
import { colors, button, onDeep } from "../kit.js";
import { gameFrame } from "./frame.js";

const W = 12;
const H = 12;
const PEAT = 20;
const CELL = 24;

export default class Peat {
  init() {
    this.reset();
  }

  reset() {
    this.cells = Array.from({ length: W * H }, () => ({
      peat: false,
      open: false,
      dam: false,
      smoke: 0,
    }));
    this.started = false;
    this.over = null; // "won" | "lost"
  }

  plant(safe) {
    const around = new Set(this.near(safe).concat(safe));
    let n = 0;
    while (n < PEAT) {
      const i = Math.floor(Math.random() * W * H);
      if (around.has(i) || this.cells[i].peat) continue;
      this.cells[i].peat = true;
      n++;
    }
    this.cells.forEach((c, i) => (c.smoke = this.near(i).filter((j) => this.cells[j].peat).length));
    this.started = true;
  }

  near(i) {
    const [x, y] = [i % W, Math.floor(i / W)];
    const out = [];
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const [nx, ny] = [x + dx, y + dy];
        if (nx >= 0 && ny >= 0 && nx < W && ny < H) out.push(ny * W + nx);
      }
    return out;
  }

  dig(i) {
    if (this.over) return;
    const c = this.cells[i];
    if (c.dam || c.open) return;
    if (!this.started) this.plant(i);
    if (c.peat) {
      this.over = "lost";
      this.cells.forEach((x) => x.peat && (x.open = true));
      return;
    }
    const stack = [i];
    while (stack.length) {
      const j = stack.pop();
      const d = this.cells[j];
      if (d.open || d.dam) continue;
      d.open = true;
      if (d.smoke === 0) stack.push(...this.near(j));
    }
    if (this.cells.every((x) => x.peat || x.open)) this.over = "won";
  }

  render(_cx) {
    const t = colors();
    const smokeColor = [
      t.ansi4,
      t.ansi2,
      t.ansi1,
      t.ansi5,
      t.ansi3,
      t.ansi6,
      t.foreground,
      t.muted,
    ];
    const dams = this.cells.filter((c) => c.dam).length;
    const cells = this.cells.map((c, i) => {
      const el = div()
        .id(`peat-${i}`)
        .absolute()
        .left((i % W) * CELL)
        .top(Math.floor(i / W) * CELL)
        .w(CELL - 2)
        .h(CELL - 2)
        .flex()
        .items_center()
        .justify_center();
      if (c.open && c.peat) return el.bg(t.blocked).text_color(onDeep()).child("▲");
      if (c.open)
        return el
          .bg(t.canvas)
          .text_color(smokeColor[c.smoke - 1] ?? t.muted)
          .child(c.smoke ? String(c.smoke) : "");
      // Unturned ground: moss, lit along its top edge.
      return el
        .bg(t.ansi2)
        .opacity(c.dam ? 1 : 0.78)
        .border_t(2)
        .border_color(t.ansi10)
        .cursor_pointer()
        .hover((s) => s.opacity(1))
        .on_click((_e, cx) => {
          this.dig(i);
          cx.notify();
        })
        .on_mouse_down("right", (_e, cx) => {
          if (!this.over) c.dam = !c.dam;
          cx.notify();
        })
        .child(
          c.dam ? div().w(12).h(6).bg(t.accent_foreground).border_t(2).border_color(t.accent) : "",
        );
    });
    const message =
      this.over === "won"
        ? "The fires are out. The Keepers nod."
        : this.over === "lost"
          ? "Smoke everywhere. The Keepers sigh."
          : "Click to dig. Right-click to dam.";
    const board = div()
      .size_full()
      .flex()
      .flex_col()
      .items_center()
      .gap(8)
      .pt(8)
      .child(
        div()
          .relative()
          .w(W * CELL - 2)
          .h(H * CELL - 2)
          .children(cells),
      )
      .child(
        div()
          .flex()
          .items_center()
          .gap(8)
          .child(
            div()
              .text_color(this.over === "lost" ? t.blocked : this.over === "won" ? t.done : t.muted)
              .child(message),
          )
          .when(Boolean(this.over), (el) =>
            el.child(button("peat-again", "Again", () => this.reset(), { primary: true })),
          ),
      );
    return gameFrame("peat", `${PEAT - dams} left`, board);
  }
}
