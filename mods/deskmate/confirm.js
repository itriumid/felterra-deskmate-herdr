// Tompel asking before he ends something: props { title, text, command, args, yes }. Doing it
// runs the command at once; then he strikes a quick swat on the dock, so you see it was him.
// It takes the keyboard when it opens: Enter presses the outlined button, Left, Right and Tab move
// between the two, and Escape keeps things as they are.

import { div } from "gpui-kit";
import { props, run, closeOverlay, setShared } from "herdr";
import { colors, root, panel, button, tompelImage, BIG, CONFIRM_WIDTH } from "./kit.js";

export default class Confirm {
  init(_properties, cx) {
    this.focus = cx.focus_handle();
    this.focus.focus();
    this.at = "yes"; // the button the keyboard is on
  }

  render(_cx) {
    const palette = colors();
    const properties = props() ?? {};
    const yes = () => {
      closeOverlay(properties.overlay);
      run(properties.command, properties.args ?? {});
      setShared("deskmate.did", { pose: "swat", at: Date.now() });
    };
    const no = () => closeOverlay(properties.overlay);
    // The words wrap beside Tompel: min_w(0) lets the column shrink to the dialog's width
    // instead of growing to the length of its longest line and spilling past the edge.
    const body = div()
      .flex()
      .w_full()
      .gap(12)
      .p(14)
      .child(tompelImage(properties.pose ?? "look-down", 76).flex_none())
      .child(
        div()
          .flex()
          .flex_col()
          .gap(10)
          .flex_1()
          .min_w(0)
          .child(
            div()
              .w_full()
              .text_size(BIG)
              .line_height("36px")
              .child(properties.title ?? "Sure?"),
          )
          .child(
            div()
              .w_full()
              .text_color(palette.muted)
              .child(properties.text ?? ""),
          )
          .child(
            div()
              .flex()
              .gap(8)
              .justify_end()
              .child(button("confirm-no", "Keep it", no, { chosen: this.at === "no" }))
              .child(
                button("confirm-yes", properties.yes ?? "Do it", yes, {
                  primary: true,
                  chosen: this.at === "yes",
                }),
              ),
          ),
      );
    return root(
      div()
        .id("confirm")
        .w(CONFIRM_WIDTH)
        .track_focus(this.focus)
        .on_key_down((event, cx) => {
          if (event.keystroke === "enter") return this.at === "yes" ? yes() : no();
          if (event.keystroke === "escape") return no();
          if (!["left", "right", "tab", "shift-tab"].includes(event.keystroke)) return;
          this.at = this.at === "yes" ? "no" : "yes";
          cx.stop_propagation();
          cx.notify();
        }),
    ).child(panel(body, { background: palette.popover, fill: false }));
  }
}
