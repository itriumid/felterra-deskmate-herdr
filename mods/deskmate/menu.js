// A popup menu: a list of items, each doing one thing (`act`): run a command, set shared state,
// or open an overlay. Separators are { sep: true }. Opened with openOverlay({ props: { role:
// "menu", items } }); closes itself after a choice.

import { div } from "gpui-kit";
import { props, run, setShared, openOverlay, closeOverlay } from "herdr";
import { colors, root, panel, measure } from "./kit.js";

export function perform(act) {
  if (!act) return;
  if (act.run) run(act.run[0], act.run[1] ?? {});
  if (act.shared) setShared(act.shared[0], act.shared[1]);
  if (act.overlay) openOverlay(act.overlay);
}

export default class Menu {
  init() {}

  render(_cx) {
    const t = colors();
    const p = props() ?? {};
    const items = p.items ?? [];
    const w = Math.max(140, ...items.map((i) => Math.ceil(measure(i.label ?? "") + 32)));
    const rows = items.map((it, i) =>
      it.sep
        ? div().h(2).my(3).mx(4).bg(t.border)
        : div()
            .id(`item-${i}`)
            .h(20)
            .px(10)
            .flex()
            .items_center()
            .cursor_pointer()
            .when(Boolean(it.disabled), (el) => el.text_color(t.dim))
            .hover((s) => (it.disabled ? s : s.bg(t.accent).text_color(t.accent_foreground)))
            .on_click(() => {
              if (it.disabled) return;
              closeOverlay(p.overlay);
              perform(it.act);
            })
            .child(it.label),
    );
    return root(div().w(w + 6)).child(panel(div().py(4).flex().flex_col().children(rows), { bg: t.popover, fill: false }));
  }
}
