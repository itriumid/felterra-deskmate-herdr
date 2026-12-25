// Tompel's notes: everything he noticed, newest first under the day it happened, so nothing is
// lost while he was quiet. A note about an agent that's still open takes you to it. The window takes
// the keyboard when it opens: Up and Down move between those notes, Enter goes, Escape closes.

import { div } from "gpui-kit";
import { ScrollHandle } from "gpui-base";
import { agents, props, run, closeOverlay, setShared } from "herdr";
import {
  colors,
  options,
  root,
  panel,
  button,
  statusDot,
  notes,
  clock,
  accentLine,
} from "./kit.js";
import { dayName } from "./system.js";
import { neighbor } from "./rows.js";

/** A note by when it was taken and what it says, as its place moves when another comes in. */
const noteKey = (entry) => `${entry.at}:${entry.text}`;

export default class Notes {
  init(_properties, cx) {
    this.focus = cx.focus_handle();
    this.focus.focus();
    this.at = null; // the note the keyboard is on
    this.scroll = ScrollHandle.new();
  }

  render(_cx) {
    const palette = colors();
    const properties = props() ?? {};
    const list = notes();
    const now = new Date();
    const open = new Set(agents().map((agent) => agent.address));
    const leads = (entry) => Boolean(entry.terminal) && open.has(entry.terminal);
    const go = (entry) => run("agent.focus", { terminal: entry.terminal });
    const leading = list.filter(leads);
    const places = new Map(); // where each note is among the rows, for scrolling to it
    const keys = (event, cx) => {
      if (event.keystroke === "escape") return closeOverlay(properties.overlay);
      if (event.keystroke === "enter") {
        const entry = leading.find((candidate) => noteKey(candidate) === this.at);
        return entry && go(entry);
      }
      if (event.keystroke !== "down" && event.keystroke !== "up") return;
      this.at = neighbor(leading.map(noteKey), this.at, event.keystroke === "down" ? 1 : -1);
      if (this.at) this.scroll.scroll_to_item(places.get(this.at));
      cx.stop_propagation();
      cx.notify();
    };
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
      const opens = leads(entry);
      const chosen = opens && noteKey(entry) === this.at;
      places.set(noteKey(entry), rows.length);
      rows.push(
        div()
          .id(`note-${index}`)
          .flex()
          .items_center()
          .gap(8)
          .px(8)
          .py(1)
          // The outline is always there, so the words don't move when it shows.
          .border(2)
          .border_color(chosen ? accentLine() : "#00000000")
          .when(chosen, (element) => element.aria_active_descendant().bg(palette.selected))
          .when(opens, (element) =>
            element
              .role("button")
              .accessibility_label(`${entry.text} Go to it`)
              .tooltip("Go to it")
              .cursor_pointer()
              .hover((style) => style.bg(palette.selected))
              // The notes move by dragging any part of them that isn't a control.
              .on_mouse_down("left", (_event, cx) => cx.stop_propagation())
              .on_click(() => go(entry)),
          )
          .child(statusDot(entry.kind === "info" ? "idle" : entry.kind, { pulse: false }))
          .child(div().flex_1().min_w(0).child(entry.text))
          .child(div().flex_none().text_color(palette.muted).child(clock(at)))
          // An arrow marks the ones that lead somewhere; the others keep its room.
          .child(
            div()
              .flex_none()
              .w(8)
              .child(opens ? "›" : ""),
          ),
      );
    });
    if (!list.length)
      rows.push(div().p(10).text_color(palette.muted).child("Nothing yet. Tompel is watching."));
    return root(div().id("notes").size_full().track_focus(this.focus).on_key_down(keys)).child(
      panel(
        div()
          .size_full()
          .flex()
          .flex_col()
          .child(head)
          .child(
            div()
              .id("notes-list")
              .flex_1()
              .min_h(0)
              .overflow_y_scroll()
              .track_scroll(this.scroll)
              .py(4)
              .children(rows),
          ),
        { background: palette.popover },
      ),
    );
  }
}
