// Writes themes/deskmate.json and themes/deskmate-light.json from @itrium/palettes, so a change
// to Rhodonite there reaches Deskmate with `npm run themes`. Nothing in the themes is typed by
// hand: the surfaces, text, accent and focus are Rhodonite's tokens (from the package's
// stylesheet), the sixteen terminal colors and the status colors are its code colors, and the
// few colors Herdr asks for that Rhodonite has no token for are blends of tokens, below.
// tests/themes.test.mjs fails when the committed files differ from what this writes.

import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { STYLESHEET_URL, tokensFor } from "@itrium/palettes/check";
import { CODE_COLORS } from "@itrium/palettes/palettes";

const stylesheet = readFileSync(STYLESHEET_URL, "utf8");

/** Rhodonite's tokens for a scheme, without the leading dashes: bg, surface, text, accent… */
function tokens(scheme) {
  const all = tokensFor(stylesheet, { palette: "rhodonite", theme: scheme, system: scheme });
  return Object.fromEntries(
    Object.entries(all)
      .filter(([name]) => name.startsWith("--"))
      .map(([name, value]) => [name.slice(2), value]),
  );
}

/** `a` laid over `b` at `amount` (0 to 1), as hex. */
function mix(a, b, amount) {
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const [x, y] = [rgb(a), rgb(b)];
  return `#${x
    .map((c, i) =>
      Math.round(c * amount + y[i] * (1 - amount))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}

const ORDER = ["black", "red", "green", "yellow", "blue", "magenta", "cyan", "white"];

export function theme(scheme) {
  const t = tokens(scheme);
  const code = CODE_COLORS[scheme].terminal;
  const dark = scheme === "dark";
  const ansi = [...ORDER, ...ORDER.map((n) => `bright${n[0].toUpperCase()}${n.slice(1)}`)].map(
    (n) => code[n],
  );
  return {
    background: t.bg,
    foreground: t.text,
    // Selected terminal text: the accent itself on light; on dark, a tint of it, so the text on
    // top stays light.
    selection: dark ? mix(t.accent, t.bg, 0.38) : t.accent,
    cursor: t.focus,
    ansi,
    colors: {
      // The desk around the panes: a step away from the text, a shade darker than the terminal on
      // dark, a pink-warmed gray on light.
      canvas: dark ? mix("#000000", t.surface, 0.32) : mix(t.accent, t.elevated, 0.15),
      chrome: dark ? t.bg : t.elevated,
      surface: t.surface,
      popover: dark ? t.elevated : t.surface,
      raised: t.elevated,
      hover: t.elevated,
      // A selected row: the accent tinted into the surface, as far as muted text on it still
      // reaches 4.5:1.
      selected: mix(t.accent, t.surface, dark ? 0.08 : 0.36),
      border: t.border,
      input: t.surface,
      foreground: t.text,
      muted: t.muted,
      // Decoration only, never text: a step quieter than muted.
      dim: mix(t.muted, t.surface, 0.75),
      accent: t.accent,
      accent_foreground: t["on-accent"],
      solid: t.text,
      solid_foreground: t.bg,
      ring: t.focus,
      working: code.yellow,
      blocked: code.red,
      done: code.green,
      idle: code.brightBlack,
      unknown: code.brightBlack,
    },
  };
}

export const FILES = { dark: "themes/deskmate.json", light: "themes/deskmate-light.json" };
export const render = (scheme) => `${JSON.stringify(theme(scheme), null, 2)}\n`;

/**
 * The palette colors the mod needs that a Herdr theme has no name for. A mod can't import the
 * package at run time, so they're written into the mod.
 */
export const MODULE = "mods/deskmate/palette.js";
export const renderModule = () =>
  `// Written by tools/build-themes.mjs from @itrium/palettes. Do not edit.\n` +
  `/** Pink as a line: Rhodonite's accent edge, by scheme. */\n` +
  `export const ACCENT_EDGE = ${JSON.stringify({ dark: tokens("dark")["accent-edge"], light: tokens("light")["accent-edge"] })};\n`;

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = new URL("..", import.meta.url);
  for (const [scheme, file] of Object.entries(FILES)) {
    writeFileSync(new URL(file, root), render(scheme));
    console.log(`Wrote ${file}`);
  }
  writeFileSync(new URL(MODULE, root), renderModule());
  console.log(`Wrote ${MODULE}`);
}
