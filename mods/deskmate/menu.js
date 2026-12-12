// A popup menu: a list of items, each doing one thing (`act`): run a command, set shared state,
// open an overlay, start the focus timer, or close a tab or space. Separators are { sep: true }.
// Opened with openOverlay({ props: { role: "menu", items } }); closes itself after a choice. It
// takes the keyboard when it opens: Up and Down move, Enter chooses, Escape (Herdr's) closes.

import { div } from "gpui-kit";
import { props, run, setShared, openOverlay, closeOverlay } from "herdr";
import { colors, root, panel, measure, startTimer } from "./kit.js";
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
  init(_p, cx) {
    this.focus = cx.focus_handle();
    this.focus.focus();
    this.at = -1; // the row the keyboard is on
  }

  render(_cx) {
    const t = colors();
    const p = props() ?? {};
    const items = p.items ?? [];
    const choosable = items.map((it, i) => (it.sep || it.disabled ? -1 : i)).filter((i) => i >= 0);
    const choose = (it) => {
      if (!it || it.sep || it.disabled) return;
      closeOverlay(p.overlay);
      perform(it.act);
    };
    const move = (by) => {
      if (!choosable.length) return;
      const k = choosable.indexOf(this.at);
      this.at =
        choosable[
          k < 0
            ? by > 0
              ? 0
              : choosable.length - 1
            : (k + by + choosable.length) % choosable.length
        ];
    };
    const w = Math.max(200, ...items.map((i) => Math.ceil(measure(i.label ?? "") + 32)));
    const rows = items.map((it, i) =>
      it.sep
        ? div().h(2).my(3).mx(4).bg(t.border)
        : div()
            .id(`item-${i}`)
            .h(26)
            .px(10)
            .flex()
            .items_center()
            .cursor_pointer()
            .when(Boolean(it.disabled), (el) => el.text_color(t.dim))
            .when(i === this.at, (el) => el.bg(t.selected).border_l(3).border_color(t.ring))
            .hover((s) => (it.disabled ? s : s.bg(t.accent).text_color(t.accent_foreground)))
            .on_click(() => choose(it))
            .child(it.label),
    );
    const keys = (e, cx) => {
      if (e.keystroke === "down") move(1);
      else if (e.keystroke === "up") move(-1);
      else if (e.keystroke === "enter") return choose(items[this.at]);
      else return;
      cx.stop_propagation();
      cx.notify();
    };
    return root(
      div()
        .id("menu")
        .w(w + 6)
        .track_focus(this.focus)
        .on_key_down(keys),
    ).child(panel(div().py(4).flex().flex_col().children(rows), { bg: t.popover, fill: false }));
  }
}
