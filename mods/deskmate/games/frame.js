// The frame every game window wears: a pink title bar with the game's name, a line of status
// on the right (score, time), and a close button. Dragging the bar moves the window.

import { div } from "gpui-kit";
import { props, closeOverlay } from "herdr";
import { colors, root, panel, onDeep } from "../kit.js";

import { GAMES } from "./list.js";

export { GAMES };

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
