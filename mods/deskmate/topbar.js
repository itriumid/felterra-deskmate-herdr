// The bar along the top. Left: room for the window buttons, then the Deskmate menu and where
// you are (space › tab). Right: the agent board (working, needs you, done; click to go to the
// next one), the focus timer while one runs, the meters (processor, graphics, memory, network,
// storage, battery), light or dark, the date and the time. Each one but the menu can be switched off
// in Settings › Look, and the meters start off: they run macOS's own tools to read, so only those
// switched on ever run. It also looks up whether macOS is set to reduce motion, for every part of
// Deskmate that moves (kit.js's `moving`).
// Dragging the bar moves the window.

import { div } from "gpui-kit";
import {
  agents,
  spaces,
  run,
  exec,
  openOverlay,
  settings,
  shared,
  setShared,
  appHome,
  readTextFile,
  writeTextFile,
  window as appWindow,
  checking,
  panes,
  home,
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
  options,
  measure,
  moving,
  sprite,
  accentLine,
  NOTES_WINDOW,
} from "./kit.js";
import { SUN, MOON } from "./art.js";
import {
  parseReduceMotion,
  parseBattery,
  describeBattery,
  batteryLow,
  parseMemory,
  parseMemoryPressure,
  parseCpu,
  parseCores,
  parseGpu,
  parseRoute,
  parseTraffic,
  stepNetwork,
  parseStorage,
  size,
  amount,
} from "./system.js";
import { tabLabel } from "./labels.js";

const LIGHTS = 78; // macOS window buttons

/**
 * The meters, in the order they show: the setting that switches each on, its label, whether it
 * follows the refresh setting (else how long between reads, once a minute unless `every` says),
 * and how to read it. `read` gets what the meters keep between reads (the memory's size, asked
 * once) and returns a reading or null.
 */
const METERS = {
  cpu: {
    option: "show_cpu",
    label: "CPU",
    fast: true,
    // Two samples a second apart: the first counts from boot. The cores are asked once.
    read: async (kept) => {
      kept.cores ??= parseCores(
        (
          await exec("sysctl", [
            "hw.ncpu",
            "hw.perflevel0.name",
            "hw.perflevel0.logicalcpu",
            "hw.perflevel1.name",
            "hw.perflevel1.logicalcpu",
          ])
        ).stdout,
      );
      const reading = parseCpu(
        (await exec("iostat", ["-n", "0", "-c", "2", "-w", "1"], { timeout: 10_000 })).stdout,
      );
      return reading && { ...reading, cores: kept.cores };
    },
    tip: (reading) =>
      `The processors are ${reading.percent}% busy${reading.cores ? ` · ${reading.cores}` : ""}`,
  },
  gpu: {
    option: "show_gpu",
    label: "GPU",
    fast: true,
    read: async () =>
      parseGpu((await exec("ioreg", ["-r", "-d", "1", "-w", "0", "-c", "IOAccelerator"])).stdout),
    tip: (reading) =>
      `The graphics processor is ${reading.percent}% busy${reading.used ? ` · ${size(reading.used)} of memory in use` : ""}`,
  },
  memory: {
    option: "show_memory",
    label: "Memory",
    fast: true,
    read: async (kept) => {
      kept.memorySize ??= Number((await exec("sysctl", ["-n", "hw.memsize"])).stdout.trim());
      const reading = parseMemory((await exec("vm_stat")).stdout, kept.memorySize);
      const pressure = parseMemoryPressure(
        (await exec("sysctl", ["kern.memorystatus_vm_pressure_level", "vm.swapusage"])).stdout,
      );
      return reading && { ...reading, ...pressure };
    },
    tip: (reading) =>
      [
        `${size(reading.used)} of ${size(reading.total)} in use`,
        `apps ${size(reading.apps)}, wired ${size(reading.wired)}, compressed ${size(reading.compressed)}`,
        reading.pressure && `pressure ${reading.pressure}`,
        reading.swap !== null &&
          (reading.swap > 0 ? `${amount(reading.swap)} swapped to disk` : "no swap"),
      ]
        .filter(Boolean)
        .join(" · "),
  },
  network: {
    option: "show_network",
    label: "Network",
    fast: true,
    // Asks this Mac only: whether it has a route out, and what its interface has moved. It
    // never contacts a server, so a dead router or a sign-in page still counts as online.
    // Shown as online or offline only, it doesn't ask what moved.
    read: async (kept) => {
      const networkInterface = parseRoute((await exec("route", ["-n", "get", "default"])).stdout);
      if (options().network === "status") {
        delete kept.network; // the speeds start again when they're shown
        return { online: Boolean(networkInterface), networkInterface, status: true };
      }
      const traffic =
        networkInterface &&
        parseTraffic(
          (await exec("netstat", ["-ibn", "-I", networkInterface])).stdout,
          networkInterface,
        );
      kept.network = stepNetwork(kept.network, networkInterface, traffic, Date.now());
      return kept.network;
    },
    tip: (reading) =>
      reading.online && reading.status
        ? `Online through ${reading.networkInterface}`
        : reading.online
          ? `Online through ${reading.networkInterface} · ${amount(reading.totalDown)} down, ${amount(reading.totalUp)} up since the speeds were switched on`
          : `Offline: this Mac has no route to a network`,
  },
  storage: {
    option: "show_storage",
    label: "Storage",
    fast: false,
    // The data volume holds your files; its disk's free space is shared with the system's.
    read: async () => {
      const result = await exec("df", ["-k", "/System/Volumes/Data"]);
      return parseStorage((result.code === 0 ? result : await exec("df", ["-k", "/"])).stdout);
    },
    tip: (reading) => `${size(reading.used)} of ${size(reading.total)} used`,
  },
  battery: {
    option: "show_battery",
    label: "Battery",
    fast: false,
    every: 10_000, // so plugging the charger in or out shows soon after
    read: async () => parseBattery((await exec("pmset", ["-g", "batt"])).stdout),
    tip: (reading) => describeBattery(reading).tip,
  },
};
const SLOW = 60_000;
/** How often macOS is asked whether it's set to reduce motion, while animations are on. */
const MOTION_EVERY = 10_000;
/**
 * A reading worth noticing: a meter nearly full, a battery nearly empty and not charging, memory
 * under pressure (macOS fills memory with cache on purpose, so how much is used says little), or
 * no network.
 */
function strained(meter, reading) {
  if (meter === "battery") return batteryLow(reading);
  if (meter === "memory" && reading.pressure) return reading.pressure !== "normal";
  if (meter === "network") return !reading.online;
  return reading.percent >= 90;
}
/**
 * A speed, "340 KB/s", in a slot wide enough for nearly any, so the bar holds still as the numbers
 * change. It sits at the slot's right edge: the room a short speed leaves goes between it and its
 * label, as in a column of figures, not after it as a gap before the next meter.
 */
const SPEED_SLOT_WIDTH = Math.ceil(measure("888 KB/s"));
const speedSlot = (bytes) =>
  div()
    .min_w(SPEED_SLOT_WIDTH)
    .flex()
    .justify_end()
    .child(`${amount(bytes)}/s`);

/**
 * A meter's number in a slot wide enough for any, at the slot's right edge like a speed: "9%"
 * turning into "!100%" moves nothing else on the bar.
 */
const NUMBER_SLOT_WIDTH = Math.ceil(measure("!100%"));
const CHARGE_SLOT_WIDTH = Math.ceil(measure("100%")); // a full battery is no warning
/** `text` in as much room as it takes with its widest digits, so a "1" doesn't shift the bar. */
const steady = (text) =>
  div()
    .min_w(Math.ceil(measure(text.replace(/\d/g, "0"))))
    .flex()
    .justify_end()
    .child(text);

/**
 * The network's kite, drawn in 2 px cells on a 12 by 14 grid, since the font has no symbol for
 * it. Online it flies: it bobs and drifts on the wind, its tail waves, and its string, held at the
 * bottom left, follows it. Offline its string has snapped and it lies on the ground, the wind
 * now and then lifting it and fluttering its tail; going offline, it falls there, and coming
 * back, it rises. The two shapes differ, so neither rests on its color alone. Without
 * animations, each holds its first frame.
 */
const CELL = 2;
/** The cells marked "#" in rows of a drawing, as [column, row], from `top` down. */
const drawn = (rows, top = 0) =>
  rows.flatMap((row, y) => [...row].flatMap((cell, x) => (cell === "#" ? [[x, y + top]] : [])));
// Wide near the top and long below, with a gap down the middle for its spine.
// prettier-ignore
const KITE = drawn([
  "........#...",
  ".......#.#..",
  "......#####.",
  ".......#.#..",
  ".......#.#..",
  "........#...",
]);
// Its tail, with two bows, waving one way and then the other.
// prettier-ignore
const KITE_TAIL = [
  drawn([
    "........#...",
    ".........#..",
    "........###.",
    ".........#..",
    "........#...",
    ".......###..",
    "........#...",
  ], 6),
  drawn([
    "........#...",
    ".......#....",
    "......###...",
    ".......#....",
    "........#...",
    "........###.",
    ".........#..",
  ], 6),
];
// From the kite's left point down to the hand that holds it, one cell a row.
const KITE_STRING = Array.from({ length: 11 }, (_, index) => [
  6 - Math.round(((index + 1) * 6) / 11),
  index + 3,
]);
// Upside down, its nose in the ground.
// prettier-ignore
const FALLEN = drawn([
  ".........#..",
  "........#.#.",
  "........#.#.",
  ".......#####",
  "........#.#.",
  ".........#..",
]);
const FALLEN_TOP = 8; // the fallen kite's top row, so its nose touches the ground
// Its tail draped from the tip, now on top, down to the ground, stirred now and then. Drawn
// from the kite's top row, as it falls with the kite.
// prettier-ignore
const FALLEN_TAIL = [
  drawn([
    "........#...",
    ".......#....",
    "....###.....",
    ".....#......",
    "....#.......",
    "...###......",
  ]),
  drawn([
    "........#...",
    ".......#....",
    "......#.....",
    "...###......",
    "...#........",
    "..###.......",
  ]),
];
// prettier-ignore
const SNAPPED = drawn([
  ".#..........",
  "#...........",
  "#...........",
], 11);
// The wind: the kite bobs up and down and drifts sideways at different paces, so it never quite
// repeats, and each cell of string moves as far as its share of the way up.
const BOB = { offset: 2, period: 1800 };
const DRIFT = { offset: -2, period: 2600 };

/** Cells at their places in one color, in a box that fills its parent. */
const cells = (list, color) =>
  div()
    .absolute()
    .top(0)
    .left(0)
    .size_full()
    .children(
      list.map(([x, y]) =>
        div()
          .absolute()
          .left(x * CELL)
          .top(y * CELL)
          .w(CELL)
          .h(CELL)
          .bg(color),
      ),
    );

/**
 * Two frames taking turns, as Tompel's on the dock do: opacity runs far past 0..1 so each switch
 * is all but instant, and the second's loop is the first's turned around. `low` further below
 * zero keeps the first frame up longer.
 */
const turns = (first, second, period, animate, low = -20, high = 21) =>
  animate
    ? [
        first.loop("opacity", { from: 1 - low, to: 1 - high, period, easing: "linear" }),
        second.loop("opacity", { from: low, to: high, period, easing: "linear" }),
      ]
    : [first];

/** A layer that swings `top` and `left` by `share` of the wind, or holds still. */
const windy = (element, share, animate) =>
  animate
    ? div()
        .absolute()
        .top(0)
        .left(0)
        .size_full()
        .loop("top", { from: 0, to: BOB.offset * share, period: BOB.period })
        .child(
          div()
            .absolute()
            .top(0)
            .left(0)
            .size_full()
            .loop("left", { from: 0, to: DRIFT.offset * share, period: DRIFT.period })
            .child(element),
        )
    : element;

/** The kite, flying when `online`, fallen when not, in `theme`'s colors. */
function kite(online, palette, animate) {
  const scene = div()
    .relative()
    .flex_none()
    .w(12 * CELL)
    .h(14 * CELL);
  // One element for the kite and its tail, so they fall and rise together between their places.
  const body = div()
    .id("kite")
    .absolute()
    .left(0)
    .top(online ? 0 : FALLEN_TOP * CELL)
    .w(12 * CELL)
    .h(14 * CELL)
    .when(animate, (element) =>
      element.transition("top", { duration: 700, easing: online ? "ease-out" : "ease-in" }),
    );
  if (online) {
    const string = KITE_STRING.map(([x, y]) =>
      windy(cells([[x, y]], palette.dim), (13 - y) / 11, animate),
    );
    const flying = body
      .child(cells(KITE, palette.muted))
      .children(
        turns(cells(KITE_TAIL[0], palette.muted), cells(KITE_TAIL[1], palette.muted), 520, animate),
      );
    return scene.children(string).child(windy(flying, 1, animate));
  }
  // Lifted a cell for a moment now and then by a gust; on the ground the rest of the time.
  const lying = turns(
    cells(FALLEN, palette.blocked),
    cells(
      FALLEN.map(([x, y]) => [x, y - 1]),
      palette.blocked,
    ),
    2600,
    animate,
    -60,
    1,
  );
  const tail = turns(
    cells(FALLEN_TAIL[0], palette.blocked),
    cells(FALLEN_TAIL[1], palette.blocked),
    640,
    animate,
  );
  return scene.child(cells(SNAPPED, palette.dim)).child(body.children(tail).children(lying));
}

/**
 * The battery's mark, in the kite's 2 px cells, five across: a bolt while it charges, a check once
 * it's charged, two bars while macOS holds the charge, a cross when it's plugged in and not
 * charging. On the battery it has none. The shapes differ, and the label says it in words, so
 * neither rests on color alone.
 */
// prettier-ignore
const BOLT = drawn([
  "...##",
  "..##.",
  ".##..",
  "#####",
  "..##.",
  ".##..",
  "##...",
]);
// prettier-ignore
const BATTERY_MARKS = {
  charging: { shape: BOLT, color: "working" },
  finishing: { shape: BOLT, color: "working" },
  charged: {
    shape: drawn([
      "....#",
      "...##",
      "#.##.",
      "###..",
      ".#...",
    ], 1),
    color: "done",
  },
  held: {
    shape: drawn([
      "##.##",
      "##.##",
      "##.##",
      "##.##",
      "##.##",
    ], 1),
    color: "muted",
  },
  stopped: {
    shape: drawn([
      "#...#",
      ".#.#.",
      "..#..",
      ".#.#.",
      "#...#",
    ], 1),
    color: "muted",
  },
};
function batteryMark(state, palette, pulse) {
  const { shape, color } = BATTERY_MARKS[state];
  return div()
    .relative()
    .flex_none()
    .w(5 * CELL)
    .h(7 * CELL)
    .when(pulse, (element) => element.loop("opacity", { from: 0.45, to: 1, period: 1600 }))
    .child(cells(shape, palette[color]));
}

/** Switches light and dark by setting `appearance` in Herdr's settings.json. */
export async function toggleAppearance() {
  const path = `${appHome()}/settings.json`;
  const text = await readTextFile(path);
  const saved = text ? JSON.parse(text) : {};
  saved.appearance = settings()?.dark ? "light" : "dark";
  await writeTextFile(path, JSON.stringify(saved, null, 2) + "\n", text);
}

/** Lets the appearance follow the system again. */
export async function followSystem() {
  const path = `${appHome()}/settings.json`;
  const text = await readTextFile(path);
  const saved = text ? JSON.parse(text) : {};
  delete saved.appearance;
  await writeTextFile(path, JSON.stringify(saved, null, 2) + "\n", text);
}

export default class TopBar {
  init(_properties, cx) {
    this.now = new Date();
    this.readings = {}; // meter → its last reading
    this.next = {}; // meter → when to read it again
    this.busy = {}; // meter → a read under way
    this.kept = {};
    if (checking()) return;
    // Checked four times a second, so a meter whose read takes its whole interval (the
    // processor's two samples a second apart) is read again soon after, not a tick later.
    // Started whatever the platform: the window may not exist yet when Herdr starts the mod,
    // so `readMeters` asks which platform it's on at each tick.
    cx.timer.every(250, (cx) => this.readMeters(cx));
    cx.timer.every(5_000, (cx) => {
      const now = new Date();
      const focus = timer();
      if (focus?.ends && Date.now() >= focus.ends) {
        setShared("deskmate.timer", { done: Date.now(), minutes: focus.minutes });
      }
      if (now.getMinutes() !== this.now.getMinutes() || focus?.ends) {
        this.now = now;
        cx.notify();
      }
    });
  }

  /** Asks macOS whether it's set to reduce motion, and tells the rest of Deskmate if it changed. */
  readMotion(cx, now) {
    if (this.busy.motion || now < (this.next.motion ?? 0)) return;
    this.busy.motion = true;
    this.next.motion = now + MOTION_EVERY;
    cx.spawn(async () => {
      const key = ["read", "com.apple.Accessibility", "ReduceMotionEnabled"];
      const still = await exec("defaults", key).then(parseReduceMotion, () => null);
      // Without an answer the last one stands: a failed read mustn't set things moving again.
      if (still !== null && still !== (shared("deskmate.still") === true))
        setShared("deskmate.still", still);
      this.busy.motion = false;
    });
  }

  /** Reads the meters that are switched on and due, on macOS while the window is on screen. */
  readMeters(cx) {
    const windowState = appWindow();
    if (windowState?.platform !== "macos" || !windowState.visible) return;
    const preferences = options();
    const now = Date.now();
    if (preferences.animations) this.readMotion(cx, now);
    for (const [name, definition] of Object.entries(METERS)) {
      if (!preferences[definition.option]) {
        if (name === "network") delete this.kept.network; // its totals start again when back on
        if (this.readings[name] !== undefined) {
          delete this.readings[name];
          this.next[name] = 0;
          cx.notify();
        }
        continue;
      }
      if (this.busy[name] || now < (this.next[name] ?? 0)) continue;
      this.busy[name] = true;
      this.next[name] =
        now + (definition.fast ? Number(preferences.refresh) * 1000 : (definition.every ?? SLOW));
      cx.spawn(async (cx) => {
        try {
          this.readings[name] = await definition.read(this.kept);
        } catch {
          this.readings[name] = null; // the tool is missing or failed: the meter stays hidden
        }
        this.busy[name] = false;
        cx.notify();
      });
    }
  }

  /** One meter: its label and number, with a small pixel bar between them if the person wants. */
  meter(name, reading, bars) {
    const palette = colors();
    const definition = METERS[name];
    const warn = strained(name, reading);
    if (name === "network") return this.networkMeter(reading, warn);
    const battery = name === "battery";
    const label = battery ? describeBattery(reading).label : definition.label;
    const animate = moving();
    const filling = battery && (reading.state === "charging" || reading.state === "finishing");
    const bar = div()
      .flex_none()
      .w(30)
      .h(10)
      .border(2)
      .border_color(palette.muted)
      .child(
        div()
          .id(`meter-${name}-fill`)
          .h_full()
          .w(Math.round((26 * reading.percent) / 100))
          .bg(warn ? palette.blocked : palette.accent)
          // Slides to each new reading instead of jumping; a charging battery pulses slowly.
          .when(animate, (element) =>
            element.transition("width", { duration: 400, easing: "ease-out" }),
          )
          .when(animate && filling, (element) =>
            element.loop("opacity", { from: 0.45, to: 1, period: 1600 }),
          ),
      );
    return (
      div()
        .id(`meter-${name}`)
        .role("meter")
        .accessibility_label(`${label} ${reading.percent}%${warn ? ", needs a look" : ""}`)
        .h_full()
        .px(8)
        .flex()
        .items_center()
        .gap(5)
        .flex_none()
        .tooltip(definition.tip(reading))
        .when(battery && Boolean(BATTERY_MARKS[reading.state]), (element) =>
          element.child(batteryMark(reading.state, palette, animate && filling)),
        )
        .child(div().text_color(palette.muted).child(label))
        .when(bars && !battery, (element) => element.child(bar))
        // The battery's bar is a battery: it has a nub at its end.
        .when(bars && battery, (element) =>
          element.child(
            div()
              .flex()
              .flex_none()
              .items_center()
              .child(bar)
              .child(div().w(2).h(4).bg(palette.muted)),
          ),
        )
        .child(
          div()
            .min_w(battery ? CHARGE_SLOT_WIDTH : NUMBER_SLOT_WIDTH)
            .flex()
            .justify_end()
            .text_color(warn ? palette.blocked : palette.foreground)
            // A mark as well as the rose, so a warning doesn't rest on color alone.
            .child(warn ? `!${reading.percent}%` : `${reading.percent}%`),
        )
    );
  }

  /**
   * Download and upload speeds while online, or the flying kite when only that's wanted; the
   * fallen kite, in rose, when offline.
   */
  networkMeter(reading, warn) {
    const palette = colors();
    const element = div()
      .id("meter-network")
      .h_full()
      .px(8)
      .flex()
      .items_center()
      .gap(5)
      .flex_none()
      .tooltip(METERS.network.tip(reading));
    // The kite for online or offline: quiet while all is well, rose when it isn't. The tooltip
    // says it in words for the pointer, and the label for a screen reader.
    const animate = moving();
    if (warn || reading.status) {
      return element
        .role("image")
        .accessibility_label(warn ? "Offline" : `Online through ${reading.networkInterface}`)
        .child(kite(!warn, palette, animate));
    }
    return element
      .role("meter")
      .accessibility_label(
        `Network: ${amount(reading.down)} a second down, ${amount(reading.up)} up`,
      )
      .child(div().text_color(palette.muted).child("Down"))
      .child(speedSlot(reading.down))
      .child(div().text_color(palette.muted).child("Up"))
      .child(speedSlot(reading.up));
  }

  /** A part of the bar that does something. `label` is what a screen reader calls it. */
  item(id, label, content, onClick, tip) {
    const palette = colors();
    return div()
      .id(id)
      .role("button")
      .accessibility_label(label)
      .h_full()
      .px(8)
      .flex()
      .items_center()
      .gap(5)
      .cursor_pointer()
      .hover((style) => style.bg(palette.hover))
      .on_mouse_down("left", (_event, cx) => cx.stop_propagation())
      .on_click((event, cx) => {
        onClick(event, cx);
        cx.notify();
      })
      .when(Boolean(tip), (element) => element.tooltip(tip))
      .children(Array.isArray(content) ? content : [content]);
  }

  /**
   * The focus timer, while one runs or rings: the minutes left, or "Break time". It's started and
   * stopped from Tompel's menu (right-click him), so it shows nothing until then.
   */
  focusItem() {
    const palette = colors();
    const focus = timer();
    if (!focus) return null;
    const left = focus.ends ? Math.max(0, Math.ceil((focus.ends - Date.now()) / 60_000)) : 0;
    return (
      div()
        .id("focus")
        .h_full()
        .px(8)
        .flex()
        .items_center()
        .gap(5)
        .flex_none()
        .tooltip(
          focus.ends
            ? "Tompel tells you when it's time for a break. Right-click him to stop it."
            : "Time for a break. Right-click Tompel when you're back.",
        )
        // A running timer's dot breathes slowly, so it reads as counting down.
        .child(
          focus.ends
            ? div()
                .w(6)
                .h(6)
                .bg(palette.accent)
                .when(moving(), (element) =>
                  element.loop("opacity", { from: 0.35, to: 1, period: 2400 }),
                )
            : div(),
        )
        .when(Boolean(focus.ends), (element) => element.child("Focus").child(steady(`${left}m`)))
        .when(!focus.ends, (element) => element.child("Break time"))
    );
  }

  render(_cx) {
    const palette = colors();
    const list = agents();
    const count = (status) => list.filter((agent) => agent.status === status).length;
    const shown = spaces().find((space) => space.active);
    const tab = shown?.tabs.find((candidate) => candidate.active);
    const next = (status) => {
      // The one after the focused agent, wrapping around, so each click moves on.
      const matching = list.filter((agent) => agent.status === status);
      const at = matching.findIndex((agent) => agent.focused);
      const next = matching[(at + 1) % matching.length];
      if (next) run("agent.focus", { terminal: next.address });
    };
    const board = [
      ["working", count("working"), "working"],
      ["blocked", count("blocked"), count("blocked") === 1 ? "needs you" : "need you"],
      ["done", count("done"), "done"],
    ]
      .filter(([, count]) => count > 0)
      .map(([status, count, word]) =>
        this.item(
          `board-${status}`,
          `${count} ${word}`,
          [statusDot(status), div().child(`${count} ${word}`)],
          () => next(status),
          `Go to the next one that's ${status === "blocked" ? "waiting" : status}`,
        ),
      );
    const dark = Boolean(settings()?.dark);
    const fullscreen = Boolean(appWindow()?.fullscreen);
    const preferences = options();
    const time = clock(this.now);
    const date = day(this.now);
    const meters = Object.keys(METERS)
      .filter((name) => preferences[METERS[name].option] && this.readings[name])
      .map((name) => this.meter(name, this.readings[name], preferences.meters === "bars"));
    return root(
      div()
        .id("topbar")
        .size_full()
        .flex()
        .items_center()
        .bg(palette.chrome)
        .border_b(2)
        .border_color(palette.border),
    )
      .child(
        div()
          .flex_none()
          .w(fullscreen ? 4 : LIGHTS),
      )
      .child(
        this.item(
          "menu",
          "Deskmate's menu",
          [div().text_color(accentLine()).child("•"), div().child("Deskmate")],
          () =>
            openOverlay({
              mod: "deskmate",
              kind: "popup",
              at: "pointer",
              frame: "none",
              props: {
                role: "menu",
                items: [
                  { label: "New space", act: { run: ["space.new", {}] } },
                  { label: "New tab", act: { run: ["tab.new", {}] } },
                  { separator: true },
                  ...gameItems(),
                  { separator: true },
                  {
                    label: "Tompel's notes",
                    act: { overlay: NOTES_WINDOW },
                  },
                  {
                    label: quiet() ? "Wake Tompel up" : "Do not disturb",
                    act: { shared: ["deskmate.quiet", !quiet()] },
                  },
                  { separator: true },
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
          .text_color(palette.muted)
          .child(
            preferences.show_place && shown
              ? `${shown.name}${tab ? ` › ${tabLabel(tab, panes(), home())}` : ""}`
              : "",
          ),
      )
      .when(preferences.show_agents, (element) => element.children(board))
      .when(preferences.show_focus && Boolean(timer()), (element) =>
        element.child(this.focusItem()),
      )
      .when(quiet(), (element) =>
        element.child(
          this.item(
            "quiet",
            "Do not disturb is on",
            div().text_color(palette.muted).child("Do not disturb"),
            () => setQuiet(false),
            "Tompel is curled up. Click to wake him.",
          ),
        ),
      )
      .children(meters)
      .when(preferences.show_appearance, (element) =>
        element.child(
          this.item(
            "appearance",
            dark ? "Dark. Switch to light" : "Light. Switch to dark",
            div()
              .relative()
              .w(9 * CELL)
              .h(9 * CELL)
              .children(
                sprite(
                  dark ? MOON : SUN,
                  { "#": dark ? palette.foreground : palette.working },
                  CELL,
                ),
              ),
            () => toggleAppearance(),
            `${dark ? "Dark: switch to light" : "Light: switch to dark"} (right-click: follow the system again)`,
          ).on_mouse_down("right", (_event, cx) => {
            cx.stop_propagation();
            followSystem();
          }),
        ),
      )
      .when(preferences.show_date, (element) =>
        element.child(div().flex_none().px(8).text_color(palette.muted).child(date)),
      )
      .when(preferences.show_time, (element) =>
        element.child(div().flex_none().px(8).child(steady(time))),
      )
      .child(div().flex_none().w(4));
  }
}
