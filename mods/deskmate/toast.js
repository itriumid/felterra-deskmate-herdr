// Herdr's notifications, in Deskmate's style. Agent ones (finished, needs you) close at once
// unless Tompel is off duty, because he already says so on the dock and in his notes.
// Everything else (errors, updates, logins) shows as a card that runs its action when clicked.

import { div, image } from "gpui-kit";
import { props, closeOverlay, run } from "herdr";
import { colors, root, panel, statusDot } from "./kit.js";

const forAgent = (properties) =>
  Boolean(properties.action?.name?.startsWith("agent.") || properties.action?.args?.terminal);
const LEVEL = { error: "blocked", warning: "working", success: "done", info: "idle" };

export default class Toast {
  init() {
    const properties = props() ?? {};
    this.skip = forAgent(properties);
    if (this.skip) closeOverlay(properties.overlay);
  }

  render(_cx) {
    if (this.skip) return div();
    const palette = colors();
    const properties = props() ?? {};
    const body = div()
      .id("toast")
      .size_full()
      .flex()
      .items_center()
      .gap(10)
      .px(12)
      .cursor_pointer()
      .on_click(() => {
        if (properties.action?.name) run(properties.action.name, properties.action.args ?? {});
        closeOverlay(properties.overlay);
      })
      .child(
        properties.icon
          ? image(properties.icon).w(16).h(16).flex_none()
          : statusDot(LEVEL[properties.level] ?? "idle", { pulse: false }),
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
              .child(properties.title ?? ""),
          )
          .when(Boolean(properties.body), (element) =>
            element.child(
              div()
                .truncate()
                .text_color(palette.muted)
                .child(String(properties.body).split("\n")[0]),
            ),
          ),
      );
    return root(div().size_full()).child(panel(body, { background: palette.popover }));
  }
}
