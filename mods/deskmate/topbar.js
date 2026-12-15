// The bar along the top. Left: room for the window buttons, then the Deskmate menu and where
// you are (space › tab). Right: the agent board (working, needs you, done; click to go to the
// next one), the focus timer, the meters (processor, memory, storage, battery), light or dark,
// the date and the time. Each one but the menu can be switched off in Settings › Look, and the
// meters start off: they run macOS's own tools to read, so only those switched on ever run.
// Dragging the bar moves the window.

import { div } from "gpui-kit";
import {
  agents,
  spaces,
  run,
  exec,
  openOverlay,
  settings,
  setShared,
  appHome,
  readTextFile,
  writeTextFile,
  window as appWindow,
  checking,
} from "herdr";
import {
  colors,
  root,
  statusDot,
  quiet,
  setQuiet,
  clock,
  day,
  gameItems,
  timer,
  stopTimer,
  options,
} from "./kit.js";
import { parseBattery, parseMemory, parseCpu, parseStorage, size } from "./system.js";

const LIGHTS = 78; // macOS window buttons

/**
 * The meters, in the order they show: the setting that switches each on, its label, whether it
 * follows the refresh setting (else once a minute), and how to read it. `read` gets what the
 * meters keep between reads (the memory's size, asked once) and returns a reading or null.
 */
const METERS = {
  cpu: {
    option: "show_cpu",
    label: "CPU",
    fast: true,
    // Two samples a second apart: the first counts from boot.
    read: async () =>
      parseCpu(
        (await exec("iostat", ["-n", "0", "-c", "2", "-w", "1"], { timeout: 10_000 })).stdout,
      ),
    tip: (r) => `The processors are ${r.percent}% busy`,
  },
  memory: {
    option: "show_memory",
    label: "Memory",
    fast: true,
    read: async (kept) => {
      kept.memsize ??= Number((await exec("sysctl", ["-n", "hw.memsize"])).stdout.trim());
      return parseMemory((await exec("vm_stat")).stdout, kept.memsize);
    },
    tip: (r) => `${size(r.used)} of ${size(r.total)} in use`,
  },
  storage: {
    option: "show_storage",
    label: "Storage",
    fast: false,
    // The data volume holds your files; its disk's free space is shared with the system's.
    read: async () => {
      const r = await exec("df", ["-k", "/System/Volumes/Data"]);
      return parseStorage((r.code === 0 ? r : await exec("df", ["-k", "/"])).stdout);
    },
    tip: (r) => `${size(r.used)} of ${size(r.total)} used`,
  },
  battery: {
    option: "show_battery",
    label: "Battery",
    fast: false,
    read: async () => parseBattery((await exec("pmset", ["-g", "batt"])).stdout),
    tip: (r) =>
      r.charging
        ? `Charging${r.left ? `, full in ${r.left}` : ""}`
        : r.plugged
          ? "Plugged in"
          : `On battery${r.left ? `, ${r.left} left` : ""}`,
  },
};
const SLOW = 60_000;
/** A reading worth noticing: a meter nearly full, or a battery nearly empty off the charger. */
const strained = (k, r) => (k === "battery" ? r.percent <= 20 && !r.plugged : r.percent >= 90);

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
    this.readings = {}; // meter → its last reading
    this.next = {}; // meter → when to read it again
    this.busy = {}; // meter → a read under way
    this.kept = {};
    if (checking()) return;
    if (appWindow()?.platform === "macos") cx.timer.every(1000, (cx) => this.readMeters(cx));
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

  /** Reads the meters that are switched on and due, while the window is on screen. */
  readMeters(cx) {
    if (appWindow()?.visible === false) return;
    const o = options();
    const now = Date.now();
    for (const [k, m] of Object.entries(METERS)) {
      if (!o[m.option]) {
        if (this.readings[k] !== undefined) {
          delete this.readings[k];
          this.next[k] = 0;
          cx.notify();
        }
        continue;
      }
      if (this.busy[k] || now < (this.next[k] ?? 0)) continue;
      this.busy[k] = true;
      this.next[k] = now + (m.fast ? Number(o.refresh) * 1000 : SLOW);
      cx.spawn(async (cx) => {
        try {
          this.readings[k] = await m.read(this.kept);
        } catch {
          this.readings[k] = null; // the tool is missing or failed: the meter stays hidden
        }
        this.busy[k] = false;
        cx.notify();
      });
    }
  }

  /** One meter: its label and number, with a small pixel bar between them if the person wants. */
  meter(k, r, bars) {
    const t = colors();
    const m = METERS[k];
    const warn = strained(k, r);
    const label = k === "battery" && r.charging ? "Charging" : m.label;
    const bar = div()
      .flex_none()
      .w(30)
      .h(10)
      .border(2)
      .border_color(t.muted)
      .child(
        div()
          .h_full()
          .w(Math.round((26 * r.percent) / 100))
          .bg(warn ? t.blocked : t.accent),
      );
    return div()
      .id(`meter-${k}`)
      .h_full()
      .px(8)
      .flex()
      .items_center()
      .gap(5)
      .flex_none()
      .tooltip(m.tip(r))
      .child(div().text_color(t.muted).child(label))
      .when(bars, (el) => el.child(bar))
      .child(
        div()
          .text_color(warn ? t.blocked : t.foreground)
          .child(`${r.percent}%`),
      );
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
      [
        f?.ends ? div().w(6).h(6).bg(t.accent) : div(),
        div()
          .text_color(f ? t.foreground : t.muted)
          .child(label),
      ],
      () => {
        if (f?.done) return stopTimer();
        openOverlay({
          mod: "deskmate",
          kind: "popup",
          at: "pointer",
          frame: "none",
          props: { role: "menu", items },
        });
      },
      f?.ends
        ? "Tompel tells you when it's time for a break"
        : "A focus timer: Tompel tells you when to take a break",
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
      .map(([s, n, word]) =>
        this.item(
          `board-${s}`,
          [statusDot(s), div().child(`${n} ${word}`)],
          () => next(s),
          `Go to the next one that's ${s === "blocked" ? "waiting" : s}`,
        ),
      );
    const dark = Boolean(settings()?.dark);
    const fullscreen = Boolean(appWindow()?.fullscreen);
    const o = options();
    const time = clock(this.now);
    const date = day(this.now);
    const meters = Object.keys(METERS)
      .filter((k) => o[METERS[k].option] && this.readings[k])
      .map((k) => this.meter(k, this.readings[k], o.meters === "bars"));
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
      .child(
        div()
          .flex_none()
          .w(fullscreen ? 4 : LIGHTS),
      )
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
                {
                  label: "Tompel's notes",
                  act: {
                    overlay: {
                      mod: "deskmate",
                      props: { role: "notes" },
                      kind: "window",
                      key: "deskmate-notes",
                      width: 460,
                      height: 380,
                    },
                  },
                },
                {
                  label: quiet() ? "Wake Tompel up" : "Do not disturb",
                  act: { shared: ["deskmate.quiet", !quiet()] },
                },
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
          .child(o.show_place && shown ? `${shown.name}${tab ? ` › ${tab.name}` : ""}` : ""),
      )
      .when(o.show_agents, (el) => el.children(board))
      .when(o.show_focus, (el) => el.child(this.focusItem()))
      .when(quiet(), (el) =>
        el.child(
          this.item(
            "quiet",
            div().text_color(t.muted).child("Do not disturb"),
            () => setQuiet(false),
            "Tompel is curled up. Click to wake him.",
          ),
        ),
      )
      .children(meters)
      .when(o.show_appearance, (el) =>
        el.child(
          this.item(
            "appearance",
            div().child(dark ? "Dark" : "Light"),
            () => toggleAppearance(),
            "Switch light and dark (right-click: follow the system again)",
          ).on_mouse_down("right", (_e, cx) => {
            cx.stop_propagation();
            followSystem();
          }),
        ),
      )
      .when(o.show_date, (el) => el.child(div().flex_none().px(8).text_color(t.muted).child(date)))
      .when(o.show_time, (el) => el.child(div().flex_none().px(8).child(time)))
      .child(div().flex_none().w(4));
  }
}
