// Tompel's notes: everything he noticed, newest first, so nothing is lost while he was quiet.

import { div } from "gpui-kit";
import { props, closeOverlay, setShared } from "herdr";
import { colors, root, panel, button, statusDot, notes, clock } from "./kit.js";

const time = (at) => clock(new Date(at));

export default class Notes {
  init() {}

  render(_cx) {
    const palette = colors();
    const properties = props() ?? {};
    const list = notes();
    const head = div()
      .flex()
      .items_center()
      .justify_between()
      .px(10)
      .h(32)
      .bg(palette.accent)
      .text_color(palette.accent_foreground)
      .child("Tompel's notes")
      .child(
        div()
          .flex()
          .gap(6)
          .child(button("notes-clear", "Clear", () => setShared("deskmate.notes", [])))
          .child(button("notes-close", "Close", () => closeOverlay(properties.overlay))),
      );
    const rows = list.length
      ? list.map((entry, index) =>
          div()
            .id(`note-${index}`)
            .flex()
            .items_center()
            .gap(8)
            .px(10)
            .py(3)
            .child(statusDot(entry.kind === "info" ? "idle" : entry.kind, { pulse: false }))
            .child(div().flex_1().child(entry.text))
            .child(div().text_color(palette.muted).child(time(entry.at))),
        )
      : [div().p(10).text_color(palette.muted).child("Nothing yet. Tompel is watching.")];
    return root(div().size_full()).child(
      panel(
        div()
          .size_full()
          .flex()
          .flex_col()
          .child(head)
          .child(div().id("notes-list").flex_1().min_h(0).overflow_y_scroll().py(4).children(rows)),
        { background: palette.popover },
      ),
    );
  }
}
