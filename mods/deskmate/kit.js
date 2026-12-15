// Deskmate's drawing kit: the font, text measured to the pixel, the pixel frame every panel
// wears, and small controls. Colors always come from theme(), so light and dark both work:
// the themes are Rhodonite's (themes/deskmate*.json).

import { div, image } from "gpui-kit";
import { theme, layoutOptions, settings, shared, setShared, playSound, openOverlay } from "herdr";
import { ADVANCES, SPACE, LINE_HEIGHT } from "./metrics.js";
import { ACCENT_EDGE } from "./palette.js";
import { formatClock, formatDate } from "./system.js";
import { GAMES, gameWindow } from "./games/list.js";

export const FONT = "Itrium Pixel";
export const ASSETS = "mods/deskmate";
/**
 * Text sizes: the font is 11 px tall, so 16.5 is one and a half times its art and 33 is three
 * times. On a Retina (2x) screen each font pixel lands on exactly 3 or 6 screen pixels, so the
 * pixel edges stay sharp. LINE is the line height that goes with TEXT.
 */
export const TEXT = 16.5;
export const BIG = 33;
export const LINE = 20;

/** How wide Tompel's confirmation is: his picture and two lines of words at 16.5 px. */
export const CONFIRM_W = 480;
/**
 * Opens Tompel's confirmation (confirm.js) with `p` as its props: title, text, command, args,
 * yes. Herdr's own dialog is narrower than the panel, so it's told the width (plus the shadow).
 */
export const confirmDialog = (p) =>
  openOverlay({
    mod: "deskmate",
    kind: "dialog",
    frame: "none",
    width: CONFIRM_W + 4,
    props: { role: "confirm", ...p },
  });

/** The theme's colors, by name. */
export const colors = () => theme();
/** The layout's options with their defaults filled in. */
export function options() {
  const o = layoutOptions() ?? {};
  return {
    balloons: o.balloons ?? "needed",
    escalate: o.escalate ?? true,
    confirm: o.confirm ?? "processes",
    antics: o.antics ?? true,
    sounds: o.sounds ?? true,
    size: o.size ?? "medium",
    // The top bar: what it shows, and how.
    show_place: o.show_place ?? true,
    show_agents: o.show_agents ?? true,
    show_focus: o.show_focus ?? true,
    show_appearance: o.show_appearance ?? true,
    show_date: o.show_date ?? true,
    date_format: o.date_format ?? "weekday",
    show_time: o.show_time ?? true,
    clock: o.clock ?? "12",
    show_cpu: o.show_cpu ?? false,
    show_gpu: o.show_gpu ?? false,
    show_memory: o.show_memory ?? false,
    show_network: o.show_network ?? false,
    network: o.network ?? "speeds",
    show_storage: o.show_storage ?? false,
    show_battery: o.show_battery ?? false,
    meters: o.meters ?? "text",
    refresh: o.refresh ?? "5",
    // Off unless asked for: Herdr doesn't pass on the system's reduced-motion setting, so motion
    // waits for someone to want it.
    animations: o.animations ?? false,
  };
}
export const dark = () => Boolean(settings()?.dark);

/** How wide `text` is in Itrium Pixel at `size` px. */
export function measure(text, size = TEXT) {
  let w = 0;
  for (const c of String(text ?? "")) w += c === " " ? SPACE : (ADVANCES[c] ?? ADVANCES["?"]);
  return (w * size) / LINE_HEIGHT;
}

/** `text` cut to fit `width` px, with an ellipsis. */
export function fit(text, width, size = TEXT) {
  text = String(text ?? "");
  if (measure(text, size) <= width) return text;
  const dots = measure("…", size);
  let out = "";
  for (const c of text) {
    if (measure(out + c, size) + dots > width) break;
    out += c;
  }
  return out + "…";
}

/** The root of every role: the font, text size and text color (the theme's, unless given). */
export function root(el, color) {
  return el
    .font_family(FONT)
    .text_size(TEXT)
    .line_height(`${LINE}px`)
    .text_color(color ?? colors().foreground);
}

/** The time as the person chose: "1:34 PM" or "13:34". */
export const clock = (d) => formatClock(d, options().clock);
/** The date as the person chose: "Sat 12 Dec", "12 Dec" or "2026-12-12". */
export const day = (d) => formatDate(d, options().date_format);

/**
 * A pixel panel: a 2 px outline, a 1 px highlight inside its top edge, and a hard 3 px shadow
 * down and right, the way pixel-art interfaces draw depth. `inner` is the content element.
 */
export function panel(inner, o = {}) {
  const t = colors();
  const shadow = o.shadow ?? 3;
  return div()
    .relative()
    .when(o.fill !== false, (el) => el.size_full())
    .when(Boolean(o.id), (el) => el.id(o.id))
    .when(shadow > 0, (el) =>
      el.child(
        div()
          .absolute()
          .top(shadow)
          .left(shadow)
          .size_full()
          .bg(o.shadowColor ?? t.border),
      ),
    )
    .child(
      div()
        .relative()
        .w_full()
        .when(o.fill !== false, (el) => el.h_full())
        .bg(o.bg ?? t.surface)
        .border(2)
        .border_color(o.edge ?? t.border)
        .child(
          div()
            .absolute()
            .top(0)
            .left(0)
            .w_full()
            .h(1)
            .bg(o.highlight ?? t.raised),
        )
        .child(inner),
    );
}

/** A small pixel button: text or an icon, with a hover state. */
export function button(id, label, onClick, o = {}) {
  const t = colors();
  const w = o.w ?? Math.ceil(measure(label) + 16);
  return div()
    .id(id)
    .flex_none()
    .h(o.h ?? 24)
    .w(w)
    .flex()
    .items_center()
    .justify_center()
    .bg(o.primary ? t.accent : t.raised)
    .text_color(o.primary ? t.accent_foreground : t.foreground)
    .border(1)
    .border_color(o.primary ? t.accent : t.border)
    .cursor_pointer()
    .hover((s) => s.bg(o.primary ? t.accent : t.hover).border_color(t.ring))
    .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
    .on_click((e, cx) => {
      onClick?.(e, cx);
      cx.notify();
    })
    .when(Boolean(o.tooltip), (el) => el.tooltip(o.tooltip))
    .child(label);
}

/** A status color by agent status. */
export function statusColor(status) {
  const t = colors();
  return { working: t.working, blocked: t.blocked, done: t.done, idle: t.idle }[status] ?? t.dim;
}

/**
 * The accent as a line (an underline, an outline): the theme's accent edge, found by its accent.
 * On light Rhodonite that's the deep rose #C46475, where pastel pink is too faint to see; the
 * Catppuccin themes draw lines in their mauve.
 */
export const accentLine = () =>
  ACCENT_EDGE[`${dark() ? "dark" : "light"}:${colors().accent}`] ?? colors().accent;
/**
 * Text on a deep status fill (the blocked rose, the sand of the Great Tiger): white on the light
 * theme's deep colors, graphite on the dark theme's pastels.
 */
export const onDeep = () => (dark() ? colors().accent_foreground : colors().solid_foreground);

/** Each status has its own glyph, so it doesn't rest on color alone. */
const GLYPH = { working: "•", blocked: "!", done: "✓", idle: "–" };

/**
 * A status glyph, pixel style, in its status color. `o.onAccent`: it sits on the pink accent,
 * where the status colors are too faint, so it takes the accent's text color and the glyph
 * carries the meaning. A space with no agents gets none (the caller leaves it out).
 */
export const DOT_W = 10;
export const hasDot = (status) => Boolean(GLYPH[status]);
export function statusDot(status, o = {}) {
  const glyph = GLYPH[status];
  if (!glyph) return div();
  const el = div()
    .flex_none()
    .w(DOT_W)
    .flex()
    .justify_center()
    .text_color(o.onAccent ? colors().accent_foreground : statusColor(status))
    .child(glyph ?? "");
  return status === "blocked" && o.pulse !== false
    ? el.loop("opacity", { from: 0.35, to: 1, period: 900 })
    : el;
}

/** One of Tompel's frames: `pose`, facing left (his default) or right. */
export function tompelImage(pose, size, facingRight = false) {
  return image(`${ASSETS}/img/tompel/${pose}${facingRight ? "-r" : ""}.png`)
    .w(size)
    .h(size);
}

/** Tompel's height in px for the size option: three-quarter, whole or one and a quarter of his art. */
export function tompelSize() {
  return { small: 57, medium: 76, large: 95 }[options().size] ?? 76;
}

// Deskmate's own sounds, in sounds/<name>.mp3. Until a sound has a file, it borrows Herdr's
// attention sound that fits it.
const SOUNDS = new Set();
const BORROWED = { meow: "blocked", chirp: "done" };

/** Plays one of Deskmate's sounds if the person wants them. */
export function sound(name) {
  if (!options().sounds) return;
  playSound(SOUNDS.has(name) ? `${ASSETS}/sounds/${name}.mp3` : (BORROWED[name] ?? "done"));
}

/** Tompel's notes: what he noticed, newest first, kept across restarts (at most 50). */
export const notes = () => shared("deskmate.notes") ?? [];
export function note(text, kind = "info") {
  const list = [{ text, kind, at: Date.now() }, ...notes()].slice(0, 50);
  setShared("deskmate.notes", list);
}

/** Do not disturb: Tompel curls up and only takes notes. */
export const quiet = () => shared("deskmate.quiet") === true;
export const setQuiet = (on) => setShared("deskmate.quiet", on);

/** The games, as menu items. */
export const gameItems = () =>
  Object.entries(GAMES).map(([game, g]) => ({
    label: g.title,
    act: { overlay: gameWindow(game) },
  }));

/** The focus timer: { ends, minutes } while running, { done: at } once it rings, else null. */
export const timer = () => shared("deskmate.timer") ?? null;
export const startTimer = (minutes) =>
  setShared("deskmate.timer", { ends: Date.now() + minutes * 60_000, minutes });
export const stopTimer = () => setShared("deskmate.timer", null);
