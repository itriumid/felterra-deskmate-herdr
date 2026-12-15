// Writes Deskmate's themes from @itrium/palettes, a dark and a light one for every palette the
// package has: themes/deskmate.json and themes/deskmate-light.json for Rhodonite, the layout's
// own, and themes/deskmate-<palette>.json and -light.json for the others (the Catppuccin
// flavors), which Herdr's theme picker offers. A change there reaches Deskmate with
// `npm run themes`. Nothing in the themes is typed by
// hand: the surfaces, text, accent and focus are Rhodonite's tokens (from the package's
// stylesheet), the sixteen terminal colors and the status colors are its code colors, and the
// few colors Herdr asks for that Rhodonite has no token for are blends of tokens, below.
// tests/themes.test.mjs fails when the committed files differ from what this writes.

import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { STYLESHEET_URL, TEXT, NON_TEXT, contrast, tokensFor } from "@itrium/palettes/check";
import { PALETTES, PALETTE_CODE_COLORS } from "@itrium/palettes/palettes";

const stylesheet = readFileSync(STYLESHEET_URL, "utf8");

/** A palette's tokens for a scheme, without the leading dashes: bg, surface, text, accent… */
function tokens(scheme, palette = "rhodonite") {
  const all = tokensFor(stylesheet, { palette, theme: scheme, system: scheme });
  return Object.fromEntries(
    Object.entries(all)
      .filter(([name]) => name.startsWith("--"))
      .map(([name, value]) => [name.slice(2), value]),
  );
}

/** `from` laid over `to` at `amount` (0 to 1), as hex. */
function mix(from, to, amount) {
  const rgb = (hex) => [1, 3, 5].map((offset) => parseInt(hex.slice(offset, offset + 2), 16));
  const [fromChannels, toChannels] = [rgb(from), rgb(to)];
  return `#${fromChannels
    .map((channel, index) =>
      Math.round(channel * amount + toChannels[index] * (1 - amount))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}

const rgb = (hex) => [1, 3, 5].map((offset) => parseInt(hex.slice(offset, offset + 2), 16));
const reads = (foreground, background, needs) =>
  contrast(rgb(foreground), rgb(background)) >= needs;

/**
 * The accent tinted into `base`, as strongly as `most` allows while every text color in `text`
 * still reaches 4.5:1 on it and every line in `lines` 3:1. Rhodonite's pale pink takes the full
 * tint; a deep accent like Latte's mauve takes less.
 */
function tint(accent, base, most, text, lines) {
  for (let amount = most; amount > 0; amount = Math.round((amount - 0.01) * 100) / 100) {
    const fill = mix(accent, base, amount);
    if (
      text.every((color) => reads(color, fill, TEXT)) &&
      lines.every((color) => reads(color, fill, NON_TEXT))
    )
      return fill;
  }
  return base;
}

const ORDER = ["black", "red", "green", "yellow", "blue", "magenta", "cyan", "white"];

export function theme(scheme, palette = "rhodonite") {
  const tokenSet = tokens(scheme, palette);
  const code = PALETTE_CODE_COLORS[palette][scheme].terminal;
  const dark = scheme === "dark";
  const ansi = [
    ...ORDER,
    ...ORDER.map((name) => `bright${name[0].toUpperCase()}${name.slice(1)}`),
  ].map((name) => code[name]);
  return {
    background: tokenSet.bg,
    foreground: tokenSet.text,
    // Selected terminal text: the accent itself on light; on dark, a tint of it, so the text on
    // top stays light.
    selection: dark ? mix(tokenSet.accent, tokenSet.bg, 0.38) : tokenSet.accent,
    cursor: tokenSet.focus,
    ansi,
    colors: {
      // The desk around the panes: a step away from the text, a shade darker than the terminal on
      // dark, a pink-warmed gray on light.
      canvas: dark
        ? mix("#000000", tokenSet.surface, 0.32)
        : tint(
            tokenSet.accent,
            tokenSet.elevated,
            0.15,
            [tokenSet.text, tokenSet.muted],
            [tokenSet.focus, tokenSet["accent-edge"]],
          ),
      chrome: dark ? tokenSet.bg : tokenSet.elevated,
      surface: tokenSet.surface,
      popover: dark ? tokenSet.elevated : tokenSet.surface,
      raised: tokenSet.elevated,
      hover: tokenSet.elevated,
      // A selected row: the accent tinted into the surface, as far as muted text on it still
      // reaches 4.5:1.
      selected: tint(
        tokenSet.accent,
        tokenSet.surface,
        dark ? 0.08 : 0.36,
        [tokenSet.text, tokenSet.muted],
        [tokenSet.focus, tokenSet["accent-edge"]],
      ),
      border: tokenSet.border,
      input: tokenSet.surface,
      foreground: tokenSet.text,
      muted: tokenSet.muted,
      // Decoration only, never text: a step quieter than muted.
      dim: mix(tokenSet.muted, tokenSet.surface, 0.75),
      accent: tokenSet.accent,
      accent_foreground: tokenSet["on-accent"],
      solid: tokenSet.text,
      solid_foreground: tokenSet.bg,
      ring: tokenSet.focus,
      working: code.yellow,
      blocked: code.red,
      done: code.green,
      idle: code.brightBlack,
      unknown: code.brightBlack,
    },
  };
}

/** Each theme's file, palette and scheme. Rhodonite's keep the names the layout uses. */
export const FILES = Object.fromEntries(
  PALETTES.flatMap(({ id }) => {
    const name = id === "rhodonite" ? "deskmate" : `deskmate-${id}`;
    return [
      [`themes/${name}.json`, { palette: id, scheme: "dark" }],
      [`themes/${name}-light.json`, { palette: id, scheme: "light" }],
    ];
  }),
);
export const render = ({ palette, scheme }) =>
  `${JSON.stringify(theme(scheme, palette), null, 2)}\n`;

/**
 * The palette colors the mod needs that a Herdr theme has no name for. A mod can't import the
 * package at run time, so they're written into the mod: each theme's accent line, keyed by its
 * accent, which is how the mod tells the themes apart.
 */
export const MODULE = "mods/deskmate/palette.js";
export function renderModule() {
  const edges = {};
  for (const { palette, scheme } of Object.values(FILES)) {
    const tokenSet = tokens(scheme, palette);
    edges[`${scheme}:${tokenSet.accent}`] = tokenSet["accent-edge"];
  }
  return (
    `// Written by tools/build-themes.mjs from @itrium/palettes. Do not edit.\n` +
    `/** The accent drawn as a line, by "scheme:accent": light Rhodonite's deep rose for its pink. */\n` +
    `export const ACCENT_EDGE = ${JSON.stringify(edges)};\n`
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = new URL("..", import.meta.url);
  for (const [file, which] of Object.entries(FILES)) {
    writeFileSync(new URL(file, root), render(which));
    console.log(`Wrote ${file}`);
  }
  writeFileSync(new URL(MODULE, root), renderModule());
  console.log(`Wrote ${MODULE}`);
}
