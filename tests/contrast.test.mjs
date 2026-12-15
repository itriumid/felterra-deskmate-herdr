// Deskmate's themes meet the brand's bar (agent-handbook itrium/brand.md): text and secondary
// text reach 4.5:1 on every surface, text on the accent too; status colors and the focus ring
// reach 3:1 where they're drawn.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ACCENT_EDGE } from "../mods/deskmate/palette.js";
import { FILES } from "../tools/build-themes.mjs";

const luminance = (hex) => {
  const [red, green, blue] = [1, 3, 5]
    .map((offset) => parseInt(hex.slice(offset, offset + 2), 16) / 255)
    .map((channel) => (channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4));
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
};
const ratio = (first, second) => {
  const [lighter, darker] = [luminance(first), luminance(second)].sort(
    (left, right) => right - left,
  );
  return (lighter + 0.05) / (darker + 0.05);
};
const SURFACES = ["canvas", "chrome", "surface", "popover", "raised", "hover", "selected", "input"];

for (const [file, { scheme }] of Object.entries(FILES)) {
  const name = file.slice("themes/".length, -".json".length);
  const dark = scheme === "dark";
  const theme = JSON.parse(readFileSync(new URL(`../${file}`, import.meta.url)));
  const colors = { ...theme.colors, background: theme.background };
  test(`${name}: text and secondary text on every surface`, () => {
    for (const foreground of ["foreground", "muted"]) {
      for (const background of [...SURFACES, "background"])
        assert.ok(
          ratio(colors[foreground], colors[background]) >= 4.5,
          `${foreground} on ${background}: ${ratio(colors[foreground], colors[background]).toFixed(2)}`,
        );
    }
  });
  test(`${name}: text on the accent`, () => {
    assert.ok(ratio(colors.accent_foreground, colors.accent) >= 4.5);
    assert.ok(ratio(colors.solid_foreground, colors.solid) >= 4.5);
  });
  test(`${name}: status colors and the focus ring`, () => {
    for (const status of ["working", "blocked", "done", "idle", "ring"]) {
      for (const background of ["canvas", "chrome", "surface", "raised"])
        assert.ok(
          ratio(colors[status], colors[background]) >= 3,
          `${status} on ${background}: ${ratio(colors[status], colors[background]).toFixed(2)}`,
        );
    }
  });
  test(`${name}: the pairs the mod draws`, () => {
    // The accent as a line (kit.accentLine): Rhodonite's pink on dark, its deep rose on light.
    const line = ACCENT_EDGE[`${scheme}:${colors.accent}`];
    assert.ok(line, `no accent line for ${scheme}:${colors.accent}: run npm run themes`);
    for (const background of ["canvas", "surface", "popover", "selected"])
      assert.ok(
        ratio(line, colors[background]) >= 3,
        `line on ${background}: ${ratio(line, colors[background]).toFixed(2)}`,
      );
    // Text on a deep fill (kit.onDeep): close buttons' hover and revealed peat on the blocked
    // color, the Great Tiger's face on sand (ANSI 3).
    const onDeep = dark ? colors.accent_foreground : colors.solid_foreground;
    for (const fill of [colors.blocked, theme.ansi[3]])
      assert.ok(ratio(onDeep, fill) >= 4.5, `text on ${fill}: ${ratio(onDeep, fill).toFixed(2)}`);
    // The menu's keyboard row: the ring on the selected fill.
    assert.ok(
      ratio(colors.ring, colors.selected) >= 3,
      `ring on selected: ${ratio(colors.ring, colors.selected).toFixed(2)}`,
    );
  });
  test(`${name}: every terminal color but the one meant for the background reads on it`, () => {
    // ANSI 0 (dark) / 7 and 15 (light) are background tones by design, as in the Ghostty themes.
    const skip = dark ? [0] : [7, 15];
    theme.ansi.forEach((color, index) => {
      if (!skip.includes(index))
        assert.ok(
          ratio(color, theme.background) >= 4.5,
          `ansi${index} ${color}: ${ratio(color, theme.background).toFixed(2)}`,
        );
    });
  });
}
