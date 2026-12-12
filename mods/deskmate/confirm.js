// Tompel asking before he ends something: props { title, text, command, args, yes }. Doing it
// runs the command at once; then he strikes a quick swat on the dock, so you see it was him.

import { div } from "gpui-kit";
import { props, run, closeOverlay, setShared } from "herdr";
import { colors, root, panel, button, tompelImage, BIG } from "./kit.js";

export default class Confirm {
  init(_p, cx) {
    this.focus = cx.focus_handle();
  }

  render(cx) {
    const t = colors();
    const p = props() ?? {};
    const yes = () => {
      closeOverlay(p.overlay);
      run(p.command, p.args ?? {});
      setShared("deskmate.did", { pose: "swat", at: Date.now() });
    };
    const no = () => closeOverlay(p.overlay);
    const body = div()
      .flex()
      .gap(12)
      .p(14)
      .child(tompelImage(p.pose ?? "look-down", 76))
      .child(
        div()
          .flex()
          .flex_col()
          .gap(10)
          .flex_1()
          .child(div().text_size(BIG).line_height("36px").child(p.title ?? "Sure?"))
          .child(div().text_color(t.muted).child(p.text ?? ""))
          .child(
            div()
              .flex()
              .gap(8)
              .justify_end()
              .child(button("confirm-no", "Keep it", no))
              .child(button("confirm-yes", p.yes ?? "Do it", yes, { primary: true })),
          ),
      );
    return root(
      div()
        .id("confirm")
        .w(480)
        .track_focus(this.focus)
        .on_key_down((e) => {
          if (e.keystroke === "enter") yes();
          if (e.keystroke === "escape") no();
        }),
    ).child(panel(body, { bg: t.popover, fill: false }));
  }
}
