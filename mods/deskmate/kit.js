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
export const CONFIRM_WIDTH = 480;
/**
 * Opens Tompel's confirmation (confirm.js) with `properties` as its props: title, text, command, args,
 * yes. Herdr's own dialog is narrower than the panel, so it's told the width (plus the shadow).
 */
export const confirmDialog = (properties) =>
  openOverlay({
    mod: "deskmate",
    kind: "dialog",
    frame: "none",
    width: CONFIRM_WIDTH + 4,
    props: { role: "confirm", ...properties },
  });

/** The theme's colors, by name. */
export const colors = () => theme();
/** The layout's options with their defaults filled in. */
export function options() {
  const preferences = layoutOptions() ?? {};
  return {
    balloons: preferences.balloons ?? "needed",
    escalate: preferences.escalate ?? true,
    confirm: preferences.confirm ?? "processes",
    antics: preferences.antics ?? true,
    sounds: preferences.sounds ?? true,
    size: preferences.size ?? "medium",
    // The top bar: what it shows, and how.
    show_place: preferences.show_place ?? true,
    show_agents: preferences.show_agents ?? true,
    show_focus: preferences.show_focus ?? true,
    show_appearance: preferences.show_appearance ?? true,
    show_date: preferences.show_date ?? true,
    date_format: preferences.date_format ?? "weekday",
    show_time: preferences.show_time ?? true,
    clock: preferences.clock ?? "12",
    show_cpu: preferences.show_cpu ?? false,
    show_gpu: preferences.show_gpu ?? false,
    show_memory: preferences.show_memory ?? false,
    show_network: preferences.show_network ?? false,
    network: preferences.network ?? "speeds",
    show_storage: preferences.show_storage ?? false,
    show_battery: preferences.show_battery ?? false,
    meters: preferences.meters ?? "text",
    refresh: preferences.refresh ?? "5",
    // Off unless asked for: Herdr doesn't pass on the system's reduced-motion setting, so motion
    // waits for someone to want it.
    animations: preferences.animations ?? false,
  };
}
export const dark = () => Boolean(settings()?.dark);

/** How wide `text` is in Itrium Pixel at `size` px. */
export function measure(text, size = TEXT) {
  let width = 0;
  for (const character of String(text ?? ""))
    width += character === " " ? SPACE : (ADVANCES[character] ?? ADVANCES["?"]);
  return (width * size) / LINE_HEIGHT;
}

/** `text` cut to fit `width` px, with an ellipsis. */
export function fit(text, width, size = TEXT) {
  text = String(text ?? "");
  if (measure(text, size) <= width) return text;
  const dots = measure("…", size);
  let out = "";
  for (const character of text) {
    if (measure(out + character, size) + dots > width) break;
    out += character;
  }
  return out + "…";
}

/** The root of every role: the font, text size and text color (the theme's, unless given). */
export function root(element, color) {
  return element
    .font_family(FONT)
    .text_size(TEXT)
    .line_height(`${LINE}px`)
    .text_color(color ?? colors().foreground);
}

/** The time as the person chose: "1:34 PM" or "13:34". */
export const clock = (date) => formatClock(date, options().clock);
/** The date as the person chose: "Sat 12 Dec", "12 Dec" or "2026-12-12". */
export const day = (date) => formatDate(date, options().date_format);

/**
 * A pixel panel: a 2 px outline, a 1 px highlight inside its top edge, and a hard 3 px shadow
 * down and right, the way pixel-art interfaces draw depth. `inner` is the content element.
 */
export function panel(inner, choices = {}) {
  const palette = colors();
  const shadow = choices.shadow ?? 3;
  return div()
    .relative()
    .when(choices.fill !== false, (element) => element.size_full())
    .when(Boolean(choices.id), (element) => element.id(choices.id))
    .when(shadow > 0, (element) =>
      element.child(
        div()
          .absolute()
          .top(shadow)
          .left(shadow)
          .size_full()
          .bg(choices.shadowColor ?? palette.border),
      ),
    )
    .child(
      div()
        .relative()
        .w_full()
        .when(choices.fill !== false, (element) => element.h_full())
        .bg(choices.background ?? palette.surface)
        .border(2)
        .border_color(choices.edge ?? palette.border)
        .child(
          div()
            .absolute()
            .top(0)
            .left(0)
            .w_full()
            .h(1)
            .bg(choices.highlight ?? palette.raised),
        )
        .child(inner),
    );
}

/** A small pixel button: text or an icon, with a hover state. */
export function button(id, label, onClick, choices = {}) {
  const palette = colors();
  const width = choices.width ?? Math.ceil(measure(label) + 16);
  return div()
    .id(id)
    .flex_none()
    .h(choices.height ?? 24)
    .w(width)
    .flex()
    .items_center()
    .justify_center()
    .bg(choices.primary ? palette.accent : palette.raised)
    .text_color(choices.primary ? palette.accent_foreground : palette.foreground)
    .border(1)
    .border_color(choices.primary ? palette.accent : palette.border)
    .cursor_pointer()
    .hover((style) =>
      style.bg(choices.primary ? palette.accent : palette.hover).border_color(palette.ring),
    )
    .on_mouse_down("left", (_event, cx) => cx.stop_propagation())
    .on_click((event, cx) => {
      onClick?.(event, cx);
      cx.notify();
    })
    .when(Boolean(choices.tooltip), (element) => element.tooltip(choices.tooltip))
    .child(label);
}

/** A status color by agent status. */
export function statusColor(status) {
  const palette = colors();
  return (
    { working: palette.working, blocked: palette.blocked, done: palette.done, idle: palette.idle }[
      status
    ] ?? palette.dim
  );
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
export const DOT_WIDTH = 10;
export const hasDot = (status) => Boolean(GLYPH[status]);
export function statusDot(status, choices = {}) {
  const glyph = GLYPH[status];
  if (!glyph) return div();
  const element = div()
    .flex_none()
    .w(DOT_WIDTH)
    .flex()
    .justify_center()
    .text_color(choices.onAccent ? colors().accent_foreground : statusColor(status))
    .child(glyph ?? "");
  return status === "blocked" && choices.pulse !== false
    ? element.loop("opacity", { from: 0.35, to: 1, period: 900 })
    : element;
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
  Object.entries(GAMES).map(([game, definition]) => ({
    label: definition.title,
    act: { overlay: gameWindow(game) },
  }));

/** The focus timer: { ends, minutes } while running, { done: at } once it rings, else null. */
export const timer = () => shared("deskmate.timer") ?? null;
export const startTimer = (minutes) =>
  setShared("deskmate.timer", { ends: Date.now() + minutes * 60_000, minutes });
export const stopTimer = () => setShared("deskmate.timer", null);
