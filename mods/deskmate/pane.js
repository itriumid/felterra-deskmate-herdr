// Each window's title bar (the layout's pane header). The focused window's is pink with graphite
// text and Tompel's head at the end: he's watching that one. Others are quiet. Buttons: split
// right, split down, zoom, close. Closing a window that runs a program asks first (Tompel asks,
// if the person wants him to).

import { div, image, svg } from "gpui-kit";
import { panes, props, run, home, setShared } from "herdr";
import {
  colors,
  root,
  fit,
  measure,
  statusDot,
  options,
  tompelHead,
  onDeep,
  confirmDialog,
} from "./kit.js";

export function where(cwd) {
  if (!cwd) return "";
  const homeFolder = home();
  return cwd === homeFolder
    ? "~"
    : cwd.startsWith(homeFolder + "/")
      ? "~" + cwd.slice(homeFolder.length)
      : cwd;
}

export function title(pane) {
  if (!pane) return "";
  if (pane.mod) return pane.name ?? pane.title ?? pane.mod;
  if (pane.name) return pane.name;
  const prog = pane.program;
  if (!prog || prog.shell) return where(pane.cwd) || prog?.name || "Terminal";
  const trimmed = (pane.title ?? "").trim();
  return trimmed && trimmed !== prog.name
    ? `${prog.name} — ${trimmed}`
    : `${prog.name} — ${where(pane.cwd)}`;
}

/** Closes a pane, asking first when the settings say so. */
export function closePane(pane) {
  const preferences = options();
  const program = pane?.terminal && pane.program && !pane.program.shell;
  const ask = preferences.confirm === "always" || (preferences.confirm === "processes" && program);
  if (!ask) {
    run("pane.close", { pane: pane.pane });
    setShared("deskmate.did", { pose: "swat", at: Date.now() });
    return;
  }
  confirmDialog({
    title: `Close ${pane.program?.name ?? "this window"}?`,
    text: program
      ? `It's still running in ${where(pane.cwd) || "this window"}. Closing ends it.`
      : "The window goes away.",
    command: "pane.close",
    args: { pane: pane.pane },
    yes: "Close it",
  });
}

/**
 * The buttons' icons, drawn in pixels: Itrium Pixel has no box-drawing shapes, so characters like
 * ▯ came out as fallback boxes. Each is a 14 × 12 window with a 2 px outline, in `color`:
 * split right has a line down its middle, split down one across, zoom a thick title bar. Close
 * keeps the font's ×, which it has.
 */
function buttonIcon(kind, color) {
  if (kind === "close") return div().child("×");
  const box = div().relative().w(14).h(12).border(2).border_color(color);
  if (kind === "split-right") return box.child(div().absolute().top(0).left(4).w(2).h(8).bg(color));
  if (kind === "split-down") return box.child(div().absolute().top(3).left(0).w(10).h(2).bg(color));
  return box.child(div().absolute().top(0).left(0).w(10).h(2).bg(color));
}

const BUTTONS = [
  ["split-right", "Split right"],
  ["split-down", "Split down"],
  ["zoom", "Zoom"],
  ["close", "Close"],
];

export default class PaneBar {
  init() {}

  render(_cx) {
    const palette = colors();
    const id = props()?.pane;
    const pane = panes().find((candidate) => candidate.pane === id);
    const on = Boolean(pane?.focused);
    const foreground = on ? palette.accent_foreground : palette.muted;
    const width = this.width ?? 600;
    const icon = pane?.program?.icon;
    const act = {
      "split-right": () => run("pane.split", { direction: "right", pane: id }),
      "split-down": () => run("pane.split", { direction: "down", pane: id }),
      zoom: () => run("pane.zoom", { pane: id }),
      close: () => closePane(pane),
    };
    const room =
      width -
      28 -
      BUTTONS.length * 22 -
      (on ? 34 : 0) -
      (pane?.branch ? measure(pane.branch) + 16 : 0) -
      24;
    return root(
      div()
        .id("pane-bar")
        .size_full()
        .flex()
        .items_center()
        .gap(6)
        .pl(8)
        .bg(on ? palette.accent : palette.raised)
        .on_size_change((size, cx) => {
          this.width = size.width;
          cx.notify();
        })
        .on_click((event) => {
          run("pane.focus", { pane: id });
          if (event.click_count === 2) run("pane.zoom", { pane: id });
        }),
      foreground,
    )
      .when(Boolean(icon), (element) =>
        element.child(
          pane.program.tint
            ? svg(icon).w(12).h(12).flex_none().text_color(foreground)
            : image(icon).w(12).h(12).flex_none(),
        ),
      )
      .when(Boolean(pane?.status), (element) =>
        element.child(statusDot(pane.status, { onAccent: on })),
      )
      .child(
        div()
          .flex_1()
          .min_w(0)
          .child(fit(title(pane), Math.max(40, room))),
      )
      .when(Boolean(pane?.branch), (element) =>
        element.child(
          div()
            .flex_none()
            .text_color(on ? palette.accent_foreground : palette.muted)
            .child(pane.branch),
        ),
      )
      .when(on, (element) =>
        element.child(
          div()
            .id("pane-tompel")
            .flex_none()
            .child(tompelHead())
            .tooltip("Tompel is watching this one"),
        ),
      )
      .child(
        div()
          .flex()
          .flex_none()
          .h_full()
          .children(
            BUTTONS.map(([action, tip]) =>
              div()
                .id(`pb-${action}`)
                .role("button")
                .accessibility_label(tip)
                .w(22)
                .h_full()
                .flex()
                .items_center()
                .justify_center()
                .cursor_pointer()
                .tooltip(tip)
                .hover((style) =>
                  style
                    .bg(
                      action === "close" ? palette.blocked : on ? palette.selected : palette.hover,
                    )
                    .text_color(action === "close" ? onDeep() : palette.foreground),
                )
                .on_mouse_down("left", (_event, cx) => cx.stop_propagation())
                .on_click((_event, cx) => {
                  cx.stop_propagation();
                  act[action]();
                })
                .child(buttonIcon(action, foreground)),
            ),
          ),
      );
  }
}
