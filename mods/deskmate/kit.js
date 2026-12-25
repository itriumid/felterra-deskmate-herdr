// Deskmate's drawing kit: the font, text measured to the pixel, the pixel frame every panel
// wears, and small controls. Colors always come from theme(), so light and dark both work:
// the themes are Rhodonite's (themes/deskmate*.json).

import { div, image } from "gpui-kit";
import { theme, layoutOptions, settings, shared, setShared, playSound, openOverlay } from "herdr";
import { TEXT, BIG, LINE, measure, fit } from "./text.js";
import { EDGE, BUTTON_HEIGHT, buttonWidth } from "./layout.js";
import { runsOf } from "./art.js";
import { ART, artWidth } from "./tompel.js";
import { ACCENT_EDGE } from "./palette.js";
import { formatClock, formatDate } from "./system.js";
import { GAMES, gameWindow } from "./games/list.js";

export { TEXT, BIG, LINE, measure, fit };

export const FONT = "Itrium Pixel";
export const ASSETS = "mods/deskmate";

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
    animations: preferences.animations ?? true,
  };
}
/**
 * Whether anything may move: the animations setting, unless macOS is set to reduce motion, which
 * the top bar looks up (Herdr doesn't pass it on) and shares. The games move either way: a game
 * that holds still isn't one, and it only opens when asked.
 */
export const moving = () => options().animations && shared("deskmate.still") !== true;
export const dark = () => Boolean(settings()?.dark);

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
 * down and right, the way pixel-art interfaces draw depth. `inner` is the content element. On the
 * accent the highlight is a paler accent: the theme's raised color is darker than it in dark mode,
 * and drew a line across the tile. `choices.hover`: the face's color under the pointer.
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
        .border(EDGE)
        .border_color(choices.edge ?? palette.border)
        .when(Boolean(choices.hover), (element) =>
          element.hover((style) => style.bg(choices.hover).border_color(palette.foreground)),
        )
        .child(
          div()
            .absolute()
            .top(0)
            .left(0)
            .w_full()
            .h(1)
            .bg(choices.background === palette.accent ? "#ffffff73" : palette.raised),
        )
        .child(inner),
    );
}

/**
 * A pixel drawing (art.js) as elements, each cell `cell` px: `palette` gives its characters their
 * colors. They're placed from the top left of whatever box they're put in.
 */
export const sprite = (rows, palette, cell, mirrored = false) =>
  runsOf(rows, mirrored).map(([column, row, length, character]) =>
    div()
      .absolute()
      .left(column * cell)
      .top(row * cell)
      .w(length * cell)
      .h(cell)
      .bg(palette[character]),
  );

/**
 * A small pixel button. Under the pointer its outline turns to the ring color and its face steps
 * up a shade (the theme's own hover color is the shade it already has). `choices.chosen`: the
 * keyboard is on it, so it wears the ring too.
 */
export function button(id, label, onClick, choices = {}) {
  const palette = colors();
  const edge = choices.primary ? accentLine() : palette.border;
  return div()
    .id(id)
    .role("button")
    .accessibility_label(label)
    .flex_none()
    .h(choices.height ?? BUTTON_HEIGHT)
    .w(choices.width ?? buttonWidth(label))
    .flex()
    .items_center()
    .justify_center()
    .bg(choices.primary ? palette.accent : palette.raised)
    .text_color(choices.primary ? palette.accent_foreground : palette.foreground)
    .border(choices.chosen ? 2 : 1)
    .border_color(choices.chosen ? palette.foreground : edge)
    .cursor_pointer()
    .hover((style) =>
      style.bg(choices.primary ? palette.accent : palette.border).border_color(palette.foreground),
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
/** The statuses in words, for a screen reader. */
const STATUS_WORDS = { working: "working", blocked: "needs you", done: "done", idle: "idle" };
export const withStatus = (name, status) =>
  STATUS_WORDS[status] ? `${name}, ${STATUS_WORDS[status]}` : name;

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
  return status === "blocked" && choices.pulse !== false && moving()
    ? element.loop("opacity", { from: 0.35, to: 1, period: 900 })
    : element;
}

/**
 * One of Tompel's frames: `pose`, facing left (his default) or right, `size` px tall. Below his
 * own 76 px it's the small Tompel, drawn for that size. A wide frame keeps his middle where a
 * sitting one has it, and hangs over on both sides.
 */
export function tompelImage(pose, size, facingRight = false) {
  const width = (size * artWidth(pose)) / ART;
  const folder = size < ART ? "tompel/small" : "tompel";
  return image(`${ASSETS}/img/${folder}/${pose}${facingRight ? "-r" : ""}.png`)
    .w(width)
    .h(size)
    .ml((size - width) / 2);
}

/** His head alone, for a title bar: 28 x 21 px. */
export const tompelHead = () => image(`${ASSETS}/img/tompel/head.png`).w(28).h(21);

/**
 * Tompel's height in px for the size option. On a Retina screen each of his pixels is then exactly
 * 3 (of the small drawing), 2 or 3 screen pixels; anything between them blurs.
 */
export function tompelSize() {
  return { small: 57, medium: 76, large: 114 }[options().size] ?? 76;
}

/** Plays one of Tompel's sounds (tompel.js's SOUNDS) if the person wants them. */
export function sound(name) {
  if (options().sounds) playSound(`${ASSETS}/sounds/${name}.mp3`);
}

/**
 * Tompel's notes: what he noticed, newest first, kept across restarts (at most 50). One about an
 * agent keeps the agent's terminal, so the note can take you there.
 */
export const notes = () => shared("deskmate.notes") ?? [];
export function note(text, kind = "info", agent = null) {
  const entry = { text, kind, at: Date.now(), terminal: agent?.address ?? null };
  setShared("deskmate.notes", [entry, ...notes()].slice(0, 50));
}
/** The overlay that opens them. */
export const NOTES_WINDOW = {
  mod: "deskmate",
  props: { role: "notes" },
  kind: "window",
  key: "deskmate-notes",
  width: 460,
  height: 380,
};

/** Do not disturb: Tompel curls up and only takes notes. */
export const quiet = () => shared("deskmate.quiet") === true;
export const setQuiet = (on) => setShared("deskmate.quiet", on);

/** The best score in a game (in Market Day, the days won), kept across restarts. 0 before one. */
export const best = (game) => shared("deskmate.best")?.[game] ?? 0;
/** Keeps `score` if it beats the game's best; returns whether it did. */
export function keepBest(game, score) {
  if (score <= best(game)) return false;
  setShared("deskmate.best", { ...shared("deskmate.best"), [game]: score });
  return true;
}

/** The games, as menu items; `full` adds what each is about and your best. */
export const gameItems = (full = false) =>
  Object.entries(GAMES).map(([game, definition]) => ({
    label: definition.title,
    act: { overlay: gameWindow(game) },
    ...(full && {
      detail: definition.blurb,
      aside: best(game) ? (game === "market" ? `${best(game)} won` : `Best ${best(game)}`) : "",
    }),
  }));

/** The focus timer: { ends, minutes } while running, { done: at } once it rings, else null. */
export const timer = () => shared("deskmate.timer") ?? null;
export const startTimer = (minutes) =>
  setShared("deskmate.timer", { ends: Date.now() + minutes * 60_000, minutes });
export const stopTimer = () => setShared("deskmate.timer", null);
