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
  tompelImage,
  onDeep,
  confirmDialog,
} from "./kit.js";

export function where(cwd) {
  if (!cwd) return "";
  const h = home();
  return cwd === h ? "~" : cwd.startsWith(h + "/") ? "~" + cwd.slice(h.length) : cwd;
}

export function title(p) {
  if (!p) return "";
  if (p.mod) return p.name ?? p.title ?? p.mod;
  if (p.name) return p.name;
  const prog = p.program;
  if (!prog || prog.shell) return where(p.cwd) || prog?.name || "Terminal";
  const t = (p.title ?? "").trim();
  return t && t !== prog.name ? `${prog.name} — ${t}` : `${prog.name} — ${where(p.cwd)}`;
}

/** Closes a pane, asking first when the settings say so. */
export function closePane(p) {
  const o = options();
  const program = p?.terminal && p.program && !p.program.shell;
  const ask = o.confirm === "always" || (o.confirm === "processes" && program);
  if (!ask) {
    run("pane.close", { pane: p.pane });
    setShared("deskmate.did", { pose: "swat", at: Date.now() });
    return;
  }
  confirmDialog({
    title: `Close ${p.program?.name ?? "this window"}?`,
    text: program
      ? `It's still running in ${where(p.cwd) || "this window"}. Closing ends it.`
      : "The window goes away.",
    command: "pane.close",
    args: { pane: p.pane },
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
    const t = colors();
    const id = props()?.pane;
    const p = panes().find((x) => x.pane === id);
    const on = Boolean(p?.focused);
    const fg = on ? t.accent_foreground : t.muted;
    const width = this.width ?? 600;
    const icon = p?.program?.icon;
    const act = {
      "split-right": () => run("pane.split", { direction: "right", pane: id }),
      "split-down": () => run("pane.split", { direction: "down", pane: id }),
      zoom: () => run("pane.zoom", { pane: id }),
      close: () => closePane(p),
    };
    const room =
      width -
      28 -
      BUTTONS.length * 22 -
      (on ? 26 : 0) -
      (p?.branch ? measure(p.branch) + 16 : 0) -
      24;
    return root(
      div()
        .id("pane-bar")
        .size_full()
        .flex()
        .items_center()
        .gap(6)
        .pl(8)
        .bg(on ? t.accent : t.raised)
        .on_size_change((s, cx) => {
          this.width = s.width;
          cx.notify();
        })
        .on_click((e) => {
          run("pane.focus", { pane: id });
          if (e.click_count === 2) run("pane.zoom", { pane: id });
        }),
      fg,
    )
      .when(Boolean(icon), (el) =>
        el.child(
          p.program.tint
            ? svg(icon).w(12).h(12).flex_none().text_color(fg)
            : image(icon).w(12).h(12).flex_none(),
        ),
      )
      .when(Boolean(p?.status), (el) => el.child(statusDot(p.status, { onAccent: on })))
      .child(
        div()
          .flex_1()
          .min_w(0)
          .child(fit(title(p), Math.max(40, room))),
      )
      .when(Boolean(p?.branch), (el) =>
        el.child(
          div()
            .flex_none()
            .text_color(on ? t.accent_foreground : t.muted)
            .child(p.branch),
        ),
      )
      .when(on, (el) =>
        el.child(
          div()
            .flex_none()
            .w(22)
            .h(22)
            .overflow_hidden()
            .child(tompelImage("rest", 38).ml(-8).mt(-2))
            .tooltip("Tompel is watching this one"),
        ),
      )
      .child(
        div()
          .flex()
          .flex_none()
          .h_full()
          .children(
            BUTTONS.map(([k, tip]) =>
              div()
                .id(`pb-${k}`)
                .w(22)
                .h_full()
                .flex()
                .items_center()
                .justify_center()
                .cursor_pointer()
                .tooltip(tip)
                .hover((s) =>
                  s
                    .bg(k === "close" ? t.blocked : on ? t.selected : t.hover)
                    .text_color(k === "close" ? onDeep() : t.foreground),
                )
                .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
                .on_click((_e, cx) => {
                  cx.stop_propagation();
                  act[k]();
                })
                .child(buttonIcon(k, fg)),
            ),
          ),
      );
  }
}
