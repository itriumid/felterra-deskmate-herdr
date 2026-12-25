// Text in Itrium Pixel, measured to the pixel: how wide it is, cut to fit, or broken into lines.
// Nothing here touches the screen, so tests can run it directly (tests/text.test.mjs).

import { ADVANCES, SPACE, LINE_HEIGHT } from "./metrics.js";

/**
 * Text sizes: the font is 11 px tall, so 16.5 is one and a half times its art and 33 is three
 * times. On a Retina (2x) screen each font pixel lands on exactly 3 or 6 screen pixels, so the
 * pixel edges stay sharp. LINE is the line height that goes with TEXT.
 */
export const TEXT = 16.5;
export const BIG = 33;
export const LINE = 20;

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

/**
 * `text` in at most `most` lines no wider than `width` px, broken between words. What's left over
 * stays on the last line, cut with an ellipsis; so is a word too long for a line of its own.
 */
export function wrap(text, width, most = Infinity, size = TEXT) {
  const lines = [];
  let words = String(text ?? "")
    .split(" ")
    .filter(Boolean);
  while (words.length) {
    let count = 1;
    while (
      count < words.length &&
      measure(words.slice(0, count + 1).join(" "), size) <= width &&
      lines.length < most - 1
    )
      count++;
    if (lines.length === most - 1) count = words.length;
    lines.push(fit(words.slice(0, count).join(" "), width, size));
    words = words.slice(count);
  }
  return lines;
}
