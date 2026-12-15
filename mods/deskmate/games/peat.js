// Peat Patrol. The forest floor hides smoldering peat. Each patch of ground you uncover says how
// many smoldering patches touch it (its smoke). Right-click (or long press) to dam a drain where
// you think the peat smolders; uncover all the safe ground to win. Your first dig is always safe.

import { div } from "gpui-kit";
import { colors, button, onDeep } from "../kit.js";
import { gameFrame } from "./frame.js";

const COLUMNS = 12;
const ROWS = 12;
const PEAT = 20;
const CELL = 24;

export default class Peat {
  init() {
    this.reset();
  }

  reset() {
    this.cells = Array.from({ length: COLUMNS * ROWS }, () => ({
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
    let placed = 0;
    while (placed < PEAT) {
      const index = Math.floor(Math.random() * COLUMNS * ROWS);
      if (around.has(index) || this.cells[index].peat) continue;
      this.cells[index].peat = true;
      placed++;
    }
    this.cells.forEach(
      (cell, index) =>
        (cell.smoke = this.near(index).filter((neighbor) => this.cells[neighbor].peat).length),
    );
    this.started = true;
  }

  near(index) {
    const [x, y] = [index % COLUMNS, Math.floor(index / COLUMNS)];
    const out = [];
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const [neighborX, neighborY] = [x + dx, y + dy];
        if (neighborX >= 0 && neighborY >= 0 && neighborX < COLUMNS && neighborY < ROWS)
          out.push(neighborY * COLUMNS + neighborX);
      }
    return out;
  }

  dig(index) {
    if (this.over) return;
    const cell = this.cells[index];
    if (cell.dam || cell.open) return;
    if (!this.started) this.plant(index);
    if (cell.peat) {
      this.over = "lost";
      this.cells.forEach((cell) => cell.peat && (cell.open = true));
      return;
    }
    const stack = [index];
    while (stack.length) {
      const next = stack.pop();
      const neighbor = this.cells[next];
      if (neighbor.open || neighbor.dam) continue;
      neighbor.open = true;
      if (neighbor.smoke === 0) stack.push(...this.near(next));
    }
    if (this.cells.every((cell) => cell.peat || cell.open)) this.over = "won";
  }

  render(_cx) {
    const palette = colors();
    const smokeColor = [
      palette.ansi4,
      palette.ansi2,
      palette.ansi1,
      palette.ansi5,
      palette.ansi3,
      palette.ansi6,
      palette.foreground,
      palette.muted,
    ];
    const dams = this.cells.filter((cell) => cell.dam).length;
    const cells = this.cells.map((cell, index) => {
      const element = div()
        .id(`peat-${index}`)
        .absolute()
        .left((index % COLUMNS) * CELL)
        .top(Math.floor(index / COLUMNS) * CELL)
        .w(CELL - 2)
        .h(CELL - 2)
        .flex()
        .items_center()
        .justify_center();
      if (cell.open && cell.peat)
        return element.bg(palette.blocked).text_color(onDeep()).child("▲");
      if (cell.open)
        return element
          .bg(palette.canvas)
          .text_color(smokeColor[cell.smoke - 1] ?? palette.muted)
          .child(cell.smoke ? String(cell.smoke) : "");
      // Unturned ground: moss, lit along its top edge.
      return element
        .bg(palette.ansi2)
        .opacity(cell.dam ? 1 : 0.78)
        .border_t(2)
        .border_color(palette.ansi10)
        .cursor_pointer()
        .hover((style) => style.opacity(1))
        .on_click((_event, cx) => {
          this.dig(index);
          cx.notify();
        })
        .on_mouse_down("right", (_event, cx) => {
          if (!this.over) cell.dam = !cell.dam;
          cx.notify();
        })
        .child(
          cell.dam
            ? div()
                .w(12)
                .h(6)
                .bg(palette.accent_foreground)
                .border_t(2)
                .border_color(palette.accent)
            : "",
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
          .w(COLUMNS * CELL - 2)
          .h(ROWS * CELL - 2)
          .children(cells),
      )
      .child(
        div()
          .flex()
          .items_center()
          .gap(8)
          .child(
            div()
              .text_color(
                this.over === "lost"
                  ? palette.blocked
                  : this.over === "won"
                    ? palette.done
                    : palette.muted,
              )
              .child(message),
          )
          .when(Boolean(this.over), (element) =>
            element.child(button("peat-again", "Again", () => this.reset(), { primary: true })),
          ),
      );
    return gameFrame("peat", `${PEAT - dams} left`, board);
  }
}
