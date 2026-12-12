// The bar along the top. Left: room for the window buttons, then the Deskmate menu and where
// you are (space › tab). Right: the agent board (working, needs you, done; click to go to the
// next one), light or dark, and the clock. Dragging the bar moves the window.

import { div } from "gpui-kit";
import { agents, spaces, run, openOverlay, settings, setShared, appHome, readTextFile, writeTextFile, window as appWindow, checking } from "herdr";
import { colors, root, statusDot, quiet, setQuiet, clock, day, gameItems, timer, stopTimer } from "./kit.js";

const LIGHTS = 78; // macOS window buttons

/** Switches light and dark by setting `appearance` in Herdr's settings.json. */
export async function toggleAppearance() {
  const path = `${appHome()}/settings.json`;
  const text = await readTextFile(path);
  const s = text ? JSON.parse(text) : {};
  s.appearance = settings()?.dark ? "light" : "dark";
  await writeTextFile(path, JSON.stringify(s, null, 2) + "\n", text);
}

/** Lets the appearance follow the system again. */
export async function followSystem() {
  const path = `${appHome()}/settings.json`;
  const text = await readTextFile(path);
  const s = text ? JSON.parse(text) : {};
  delete s.appearance;
  await writeTextFile(path, JSON.stringify(s, null, 2) + "\n", text);
}

export default class TopBar {
  init(_p, cx) {
    this.now = new Date();
    if (checking()) return;
    cx.timer.every(5_000, (cx) => {
      const now = new Date();
      const f = timer();
      if (f?.ends && Date.now() >= f.ends) {
        setShared("deskmate.timer", { done: Date.now(), minutes: f.minutes });
      }
      if (now.getMinutes() !== this.now.getMinutes() || f?.ends) {
        this.now = now;
        cx.notify();
      }
    });
  }

  item(id, el, onClick, tip) {
    const t = colors();
    return div()
      .id(id)
      .h_full()
      .px(8)
      .flex()
      .items_center()
      .gap(5)
      .cursor_pointer()
      .hover((s) => s.bg(t.hover))
      .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
      .on_click((e, cx) => {
        onClick(e, cx);
        cx.notify();
      })
      .when(Boolean(tip), (x) => x.tooltip(tip))
      .children(Array.isArray(el) ? el : [el]);
  }

  focusItem() {
    const t = colors();
    const f = timer();
    const left = f?.ends ? Math.max(0, Math.ceil((f.ends - Date.now()) / 60_000)) : 0;
    const label = f?.ends ? `Focus ${left}m` : f?.done ? "Break time" : "Focus";
    const items = f?.ends
      ? [{ label: "Stop the timer", act: { shared: ["deskmate.timer", null] } }]
      : [15, 25, 50].map((m) => ({ label: `Focus for ${m} minutes`, act: { timer: m } }));
    return this.item(
      "focus",
      [f?.ends ? div().w(6).h(6).bg(t.accent) : div(), div().text_color(f ? t.foreground : t.muted).child(label)],
      () => {
        if (f?.done) return stopTimer();
        openOverlay({ mod: "deskmate", kind: "popup", at: "pointer", frame: "none", props: { role: "menu", items } });
      },
      f?.ends ? "Tompel tells you when it's time for a break" : "A focus timer: Tompel tells you when to take a break",
    );
  }

  render(_cx) {
    const t = colors();
    const list = agents();
    const count = (s) => list.filter((a) => a.status === s).length;
    const shown = spaces().find((s) => s.active);
    const tab = shown?.tabs.find((x) => x.active);
    const next = (status) => {
      // The one after the focused agent, wrapping around, so each click moves on.
      const matching = list.filter((x) => x.status === status);
      const at = matching.findIndex((x) => x.focused);
      const a = matching[(at + 1) % matching.length];
      if (a) run("agent.focus", { terminal: a.address });
    };
    const board = [
      ["working", count("working"), "working"],
      ["blocked", count("blocked"), "need you"],
      ["done", count("done"), "done"],
    ]
      .filter(([, n]) => n > 0)
      .map(([s, n, word]) => this.item(`board-${s}`, [statusDot(s), div().child(`${n} ${word}`)], () => next(s), `Go to the next one that's ${s === "blocked" ? "waiting" : s}`));
    const dark = Boolean(settings()?.dark);
    const fullscreen = Boolean(appWindow()?.fullscreen);
    const time = clock(this.now);
    const date = day(this.now);
    return root(
      div()
        .id("topbar")
        .size_full()
        .flex()
        .items_center()
        .bg(t.chrome)
        .border_b(2)
        .border_color(t.border),
    )
      .child(div().flex_none().w(fullscreen ? 4 : LIGHTS))
      .child(
        this.item("menu", [div().text_color(t.accent).child("•"), div().child("Deskmate")], () =>
          openOverlay({
            mod: "deskmate",
            kind: "popup",
            at: "pointer",
            frame: "none",
            props: {
              role: "menu",
              items: [
                { label: "New space…", act: { run: ["space.new", {}] } },
                { label: "New tab", act: { run: ["tab.new", {}] } },
                { sep: true },
                ...gameItems(),
                { sep: true },
                { label: "Tompel's notes", act: { overlay: { mod: "deskmate", props: { role: "notes" }, kind: "window", key: "deskmate-notes", width: 460, height: 380 } } },
                { label: quiet() ? "Wake Tompel up" : "Do not disturb", act: { shared: ["deskmate.quiet", !quiet()] } },
                { sep: true },
                { label: "Settings…", act: { run: ["app.settings", { section: "look" }] } },
                { label: "Other layouts", act: { run: ["layout.switch", {}] } },
              ],
            },
          }),
        ),
      )
      .child(
        div()
          .flex_1()
          .min_w(0)
          .truncate()
          .px(8)
          .text_color(t.muted)
          .child(shown ? `${shown.name}${tab ? ` › ${tab.name}` : ""}` : ""),
      )
      .children(board)
      .child(this.focusItem())
      .when(quiet(), (el) => el.child(this.item("quiet", div().text_color(t.muted).child("Do not disturb"), () => setQuiet(false), "Tompel is curled up. Click to wake him.")))
      .child(
        this.item("appearance", div().child(dark ? "Dark" : "Light"), () => toggleAppearance(), "Switch light and dark (right-click: follow the system again)").on_mouse_down(
          "right",
          (_e, cx) => {
            cx.stop_propagation();
            followSystem();
          },
        ),
      )
      .child(div().flex_none().px(8).text_color(t.muted).child(date))
      .child(div().flex_none().pr(12).child(time));
  }
}
