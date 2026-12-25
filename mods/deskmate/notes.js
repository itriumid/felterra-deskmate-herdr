// Tompel's notes: everything he noticed, newest first under the day it happened, so nothing is
// lost while he was quiet. A note about an agent that's still open takes you to it.

import { div } from "gpui-kit";
import { agents, props, run, closeOverlay, setShared } from "herdr";
import { colors, options, root, panel, button, statusDot, notes, clock } from "./kit.js";
import { dayName } from "./system.js";

export default class Notes {
  init() {}

  render(_cx) {
    const palette = colors();
    const properties = props() ?? {};
    const list = notes();
    const now = new Date();
    const open = new Set(agents().map((agent) => agent.address));
    const head = div()
      .flex()
      .flex_none()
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
          .when(list.length > 0, (element) =>
            element.child(
              button("notes-clear", "Clear", () => setShared("deskmate.notes", []), {
                tooltip: "Throw all the notes away",
              }),
            ),
          )
          .child(button("notes-close", "Close", () => closeOverlay(properties.overlay))),
      );
    const rows = [];
    let day = null;
    list.forEach((entry, index) => {
      const at = new Date(entry.at);
      const name = dayName(at, now, options().date_format);
      if (name !== day) {
        day = name;
        rows.push(
          div()
            .px(10)
            .pt(index ? 8 : 2)
            .pb(2)
            .flex()
            .items_center()
            .gap(8)
            .text_color(palette.muted)
            .child(name)
            .child(div().flex_1().h(2).bg(palette.border)),
        );
      }
      const leads = Boolean(entry.terminal) && open.has(entry.terminal);
      rows.push(
        div()
          .id(`note-${index}`)
          .flex()
          .items_center()
          .gap(8)
          .px(10)
          .py(3)
          .when(leads, (element) =>
            element
              .role("button")
              .accessibility_label(`${entry.text} Go to it`)
              .tooltip("Go to it")
              .cursor_pointer()
              .hover((style) => style.bg(palette.selected))
              // The notes move by dragging any part of them that isn't a control.
              .on_mouse_down("left", (_event, cx) => cx.stop_propagation())
              .on_click(() => run("agent.focus", { terminal: entry.terminal })),
          )
          .child(statusDot(entry.kind === "info" ? "idle" : entry.kind, { pulse: false }))
          .child(div().flex_1().min_w(0).child(entry.text))
          .child(div().flex_none().text_color(palette.muted).child(clock(at)))
          // An arrow marks the ones that lead somewhere; the others keep its room.
          .child(
            div()
              .flex_none()
              .w(8)
              .child(leads ? "›" : ""),
          ),
      );
    });
    if (!list.length)
      rows.push(div().p(10).text_color(palette.muted).child("Nothing yet. Tompel is watching."));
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
