// Tompel's notes: everything he noticed, newest first, so nothing is lost while he was quiet.

import { div } from "gpui-kit";
import { props, closeOverlay, setShared } from "herdr";
import { colors, root, panel, button, statusDot, notes, clock } from "./kit.js";

const time = (at) => clock(new Date(at));

export default class Notes {
  init() {}

  render(_cx) {
    const t = colors();
    const p = props() ?? {};
    const list = notes();
    const head = div()
      .flex()
      .items_center()
      .justify_between()
      .px(10)
      .h(26)
      .bg(t.accent)
      .text_color(t.accent_foreground)
      .child("Tompel's notes")
      .child(
        div()
          .flex()
          .gap(6)
          .child(button("notes-clear", "Clear", () => setShared("deskmate.notes", [])))
          .child(button("notes-close", "Close", () => closeOverlay(p.overlay))),
      );
    const rows = list.length
      ? list.map((n, i) =>
          div()
            .id(`note-${i}`)
            .flex()
            .items_center()
            .gap(8)
            .px(10)
            .py(3)
            .child(statusDot(n.kind === "info" ? "idle" : n.kind, { pulse: false }))
            .child(div().flex_1().child(n.text))
            .child(div().text_color(t.muted).child(time(n.at))),
        )
      : [div().p(10).text_color(t.muted).child("Nothing yet. Tompel is watching.")];
    return root(div().size_full()).child(
      panel(
        div()
          .size_full()
          .flex()
          .flex_col()
          .child(head)
          .child(div().id("notes-list").flex_1().min_h(0).overflow_y_scroll().py(4).children(rows)),
        { bg: t.popover },
      ),
    );
  }
}
