// The frame every game window wears: a pink title bar with the game's name, a line of status
// on the right (score, time), and a close button. Dragging the bar moves the window.

import { div } from "gpui-kit";
import { props, closeOverlay } from "herdr";
import { colors, root, panel, button, best, onDeep, BIG } from "../kit.js";

import { GAMES } from "./list.js";

export { GAMES };

/** "Best 12", for the title bar between rounds; nothing before there is one. */
export const bestSoFar = (game) => (best(game) ? `Best ${best(game)}` : "");

/**
 * The card over a game's scene before a round and after it: a heading, lines about it (the empty
 * ones left out) and the button that starts one. On the theme's own panel color, so it reads the
 * same over any scene. `high`: near the top, clear of what stands at the bottom.
 */
export function gameCard({ id, heading, lines, action, start, high = false }) {
  const palette = colors();
  return div()
    .absolute()
    .left(0)
    .top(0)
    .size_full()
    .flex()
    .justify_center()
    .when(high, (element) => element.items_start().pt(28))
    .when(!high, (element) => element.items_center())
    .child(
      div()
        .flex()
        .flex_col()
        .items_center()
        .gap(8)
        .px(20)
        .py(14)
        .bg(palette.popover)
        .border(2)
        .border_color(palette.border)
        .text_color(palette.foreground)
        .child(div().text_size(BIG).line_height("36px").child(heading))
        .children(lines.filter(Boolean).map((line) => div().text_color(palette.muted).child(line)))
        .child(button(id, action, (_event, cx) => start(cx), { primary: true })),
    );
}

/** Wraps a game's content in its window. */
export function gameFrame(name, status, content) {
  const palette = colors();
  const properties = props() ?? {};
  const title = div()
    .h(28)
    .flex()
    .items_center()
    .gap(8)
    .pl(8)
    .bg(palette.accent)
    .text_color(palette.accent_foreground)
    .child(div().flex_1().child(GAMES[name].title))
    .child(div().child(status ?? ""))
    .child(
      div()
        .id("game-close")
        .role("button")
        .accessibility_label("Close")
        .w(28)
        .h_full()
        .flex()
        .items_center()
        .justify_center()
        .cursor_pointer()
        .hover((style) => style.bg(palette.blocked).text_color(onDeep()))
        .on_mouse_down("left", (_event, cx) => cx.stop_propagation())
        .on_click(() => closeOverlay(properties.overlay))
        .child("×"),
    );
  return root(div().size_full()).child(
    panel(
      div()
        .size_full()
        .flex()
        .flex_col()
        .child(title)
        .child(div().flex_1().min_h(0).relative().child(content)),
      { background: palette.surface },
    ),
  );
}
