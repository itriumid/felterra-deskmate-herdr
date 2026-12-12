// Herdr's notifications, in Deskmate's style. Agent ones (finished, needs you) close at once
// unless Tompel is off duty, because he already says so on the dock and in his notes.
// Everything else (errors, updates, logins) shows as a card that runs its action when clicked.

import { div, image } from "gpui-kit";
import { props, closeOverlay, run } from "herdr";
import { colors, root, panel, statusDot } from "./kit.js";

const forAgent = (p) => Boolean(p.action?.name?.startsWith("agent.") || p.action?.args?.terminal);
const LEVEL = { error: "blocked", warning: "working", success: "done", info: "idle" };

export default class Toast {
  init() {
    const p = props() ?? {};
    this.skip = forAgent(p);
    if (this.skip) closeOverlay(p.overlay);
  }

  render(_cx) {
    if (this.skip) return div();
    const t = colors();
    const p = props() ?? {};
    const body = div()
      .id("toast")
      .size_full()
      .flex()
      .items_center()
      .gap(10)
      .px(12)
      .cursor_pointer()
      .on_click(() => {
        if (p.action?.name) run(p.action.name, p.action.args ?? {});
        closeOverlay(p.overlay);
      })
      .child(
        p.icon
          ? image(p.icon).w(16).h(16).flex_none()
          : statusDot(LEVEL[p.level] ?? "idle", { pulse: false }),
      )
      .child(
        div()
          .flex_1()
          .min_w(0)
          .flex()
          .flex_col()
          .child(
            div()
              .truncate()
              .child(p.title ?? ""),
          )
          .when(Boolean(p.body), (el) =>
            el.child(div().truncate().text_color(t.muted).child(String(p.body).split("\n")[0])),
          ),
      );
    return root(div().size_full()).child(panel(body, { bg: t.popover }));
  }
}
