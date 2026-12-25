// A popup menu: a list of items, each doing one thing (`act`): run a command, set shared state,
// open an overlay, start the focus timer, or close a tab or space. Separators are { separator: true }.
// An item can have a second line about it (`detail`) and a word at its right edge (`aside`).
// Opened with openOverlay({ props: { role: "menu", items } }); closes itself after a choice. It
// takes the keyboard when it opens: Up and Down move, Enter chooses, Escape (Herdr's) closes. The
// pointer moves the same row, so there's only ever one.

import { div } from "gpui-kit";
import { props, run, setShared, openOverlay, closeOverlay } from "herdr";
import { colors, root, panel, measure, accentLine, startTimer } from "./kit.js";
import { close } from "./closing.js";

export function perform(act) {
  if (!act) return;
  if (act.run) run(act.run[0], act.run[1] ?? {});
  if (act.shared) setShared(act.shared[0], act.shared[1]);
  if (act.overlay) openOverlay(act.overlay);
  if (act.timer) startTimer(act.timer);
  if (act.close) close(act.close[0], act.close[1]);
}

export default class Menu {
  init(_properties, cx) {
    this.focus = cx.focus_handle();
    this.focus.focus();
    this.at = -1; // the row the keyboard or the pointer is on
  }

  render(_cx) {
    const palette = colors();
    const properties = props() ?? {};
    const items = properties.items ?? [];
    const choosable = items
      .map((item, index) => (item.separator || item.disabled ? -1 : index))
      .filter((index) => index >= 0);
    const choose = (item) => {
      if (!item || item.separator || item.disabled) return;
      closeOverlay(properties.overlay);
      perform(item.act);
    };
    const move = (step) => {
      if (!choosable.length) return;
      const position = choosable.indexOf(this.at);
      this.at =
        choosable[
          position < 0
            ? step > 0
              ? 0
              : choosable.length - 1
            : (position + step + choosable.length) % choosable.length
        ];
    };
    const wide = ({ label, detail, aside }) =>
      Math.max(measure(label) + (aside ? measure(aside) + 24 : 0), measure(detail));
    const width = Math.max(200, ...items.map((item) => Math.ceil(wide(item) + 32)));
    const rows = items.map((item, index) =>
      item.separator
        ? div().h(2).my(3).mx(4).bg(palette.border)
        : div()
            .id(`item-${index}`)
            .role("menu_item")
            .accessibility_label([item.label, item.detail, item.aside].filter(Boolean).join(". "))
            .h(item.detail ? 46 : 26)
            .px(8)
            .flex()
            .items_center()
            .cursor_pointer()
            // The outline is always there, so the words don't move when it shows.
            .border(2)
            .border_color(index === this.at ? accentLine() : "#00000000")
            .when(Boolean(item.disabled), (element) => element.text_color(palette.dim))
            .when(index === this.at, (element) =>
              element
                .aria_active_descendant()
                .bg(palette.accent)
                .text_color(palette.accent_foreground),
            )
            .on_mouse_move((_event, cx) => {
              if (item.disabled || this.at === index) return;
              this.at = index;
              cx.notify();
            })
            .on_click(() => choose(item))
            .child(
              div()
                .flex_1()
                .child(item.label)
                .when(Boolean(item.detail), (element) =>
                  element.child(
                    div()
                      .text_color(index === this.at ? palette.accent_foreground : palette.muted)
                      .child(item.detail),
                  ),
                ),
            )
            .when(Boolean(item.aside), (element) =>
              element.items_start().child(div().flex_none().child(item.aside)),
            ),
    );
    const keys = (event, cx) => {
      if (event.keystroke === "down") move(1);
      else if (event.keystroke === "up") move(-1);
      else if (event.keystroke === "enter") return choose(items[this.at]);
      else return;
      cx.stop_propagation();
      cx.notify();
    };
    return root(
      div()
        .id("menu")
        .role("menu")
        .w(width + 6)
        .track_focus(this.focus)
        .on_key_down(keys),
    ).child(
      panel(div().py(4).flex().flex_col().children(rows), {
        background: palette.popover,
        fill: false,
      }),
    );
  }
}
