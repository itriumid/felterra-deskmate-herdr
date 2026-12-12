// Deskmate's themes meet the brand's bar (agent-handbook itrium/brand.md): text and secondary
// text reach 4.5:1 on every surface, text on the accent too; status colors and the focus ring
// reach 3:1 where they're drawn.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ACCENT_EDGE } from "../mods/deskmate/palette.js";
import { FILES } from "../tools/build-themes.mjs";

const luminance = (hex) => {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
const SURFACES = ["canvas", "chrome", "surface", "popover", "raised", "hover", "selected", "input"];

for (const [file, { scheme }] of Object.entries(FILES)) {
  const name = file.slice("themes/".length, -".json".length);
  const dark = scheme === "dark";
  const theme = JSON.parse(readFileSync(new URL(`../${file}`, import.meta.url)));
  const c = { ...theme.colors, background: theme.background };
  test(`${name}: text and secondary text on every surface`, () => {
    for (const fg of ["foreground", "muted"]) {
      for (const bg of [...SURFACES, "background"])
        assert.ok(ratio(c[fg], c[bg]) >= 4.5, `${fg} on ${bg}: ${ratio(c[fg], c[bg]).toFixed(2)}`);
    }
  });
  test(`${name}: text on the accent`, () => {
    assert.ok(ratio(c.accent_foreground, c.accent) >= 4.5);
    assert.ok(ratio(c.solid_foreground, c.solid) >= 4.5);
  });
  test(`${name}: status colors and the focus ring`, () => {
    for (const s of ["working", "blocked", "done", "idle", "ring"]) {
      for (const bg of ["canvas", "chrome", "surface", "raised"])
        assert.ok(ratio(c[s], c[bg]) >= 3, `${s} on ${bg}: ${ratio(c[s], c[bg]).toFixed(2)}`);
    }
  });
  test(`${name}: the pairs the mod draws`, () => {
    // The accent as a line (kit.accentLine): Rhodonite's pink on dark, its deep rose on light.
    const line = ACCENT_EDGE[`${scheme}:${c.accent}`];
    assert.ok(line, `no accent line for ${scheme}:${c.accent}: run npm run themes`);
    for (const bg of ["canvas", "surface", "popover", "selected"])
      assert.ok(ratio(line, c[bg]) >= 3, `line on ${bg}: ${ratio(line, c[bg]).toFixed(2)}`);
    // Text on a deep fill (kit.onDeep): close buttons' hover and revealed peat on the blocked
    // color, the Great Tiger's face on sand (ANSI 3).
    const onDeep = dark ? c.accent_foreground : c.solid_foreground;
    for (const fill of [c.blocked, theme.ansi[3]])
      assert.ok(ratio(onDeep, fill) >= 4.5, `text on ${fill}: ${ratio(onDeep, fill).toFixed(2)}`);
    // The menu's keyboard row: the ring on the selected fill.
    assert.ok(
      ratio(c.ring, c.selected) >= 3,
      `ring on selected: ${ratio(c.ring, c.selected).toFixed(2)}`,
    );
  });
  test(`${name}: every terminal color but the one meant for the background reads on it`, () => {
    // ANSI 0 (dark) / 7 and 15 (light) are background tones by design, as in the Ghostty themes.
    const skip = dark ? [0] : [7, 15];
    theme.ansi.forEach((a, i) => {
      if (!skip.includes(i))
        assert.ok(
          ratio(a, theme.background) >= 4.5,
          `ansi${i} ${a}: ${ratio(a, theme.background).toFixed(2)}`,
        );
    });
  });
}
