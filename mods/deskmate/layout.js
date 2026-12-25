// How big things are on the dock, worked out from their words and the room there is. Nothing here
// touches the screen, so tests can run it directly (tests/layout.test.mjs).

import { LINE, measure, wrap } from "./text.js";

/** A panel's outline: 2 px on each side, inside its width. */
export const EDGE = 2;
export const TILE_HEIGHT = 30;
/** The room beside a tile's words, inside its outline. */
export const TILE_PADDING = 8;
/** Between a tile's status glyph, its name and its branch. */
export const TILE_GAP = 6;

/** A panel tile's width: its words (and a glyph `mark` px wide before them) and its outline. */
export const tileWidth = (words, mark = 0) =>
  Math.ceil(2 * (EDGE + TILE_PADDING) + (mark ? mark + TILE_GAP : 0) + measure(words));

export const BUTTON_HEIGHT = 24;
/** A button's width: its label and the room around it. */
export const buttonWidth = (label) => Math.ceil(measure(label) + 16);

// The balloon. Its words go beside its buttons, so it stays low enough for the ledge even on the
// shortest dock; only when that leaves too little room for them do the buttons go underneath.
const BALLOON_PADDING = { across: 8, down: 6 };
const BALLOON_WORDS = 400; // the widest its words go
const BALLOON_LEAST = 170; // the narrowest they stay beside the buttons
const BALLOON_GAP = 12; // between the words and the buttons beside them
export const BUTTON_GAP = 6;
const STACK_GAP = 4; // between the words and the buttons underneath

/**
 * Tompel's balloon: `text` broken into lines, and the panel's size, for `room` px beside him.
 * `labels` are its buttons'. It's as narrow as its words allow on two lines (one, with the buttons
 * underneath), and never wider than the room.
 * @returns {{ lines: string[], width: number, height: number, stacked: boolean }}
 */
export function balloonShape({ text, labels = [], room }) {
  const buttons =
    labels.reduce((sum, label) => sum + buttonWidth(label), 0) +
    BUTTON_GAP * Math.max(0, labels.length - 1);
  const frame = 2 * (EDGE + BALLOON_PADDING.across);
  const tall = 2 * (EDGE + BALLOON_PADDING.down);
  const beside = labels.length ? buttons + BALLOON_GAP : 0;
  const words = Math.min(BALLOON_WORDS, room - frame - beside);
  if (labels.length && words < BALLOON_LEAST) {
    const lines = wrap(text, room - frame, 1);
    return {
      lines,
      width: Math.min(room, Math.ceil(Math.max(measure(lines[0]), buttons)) + frame),
      height: tall + LINE + STACK_GAP + BUTTON_HEIGHT,
      stacked: true,
    };
  }
  // The narrowest two lines that still hold every word, whole.
  const whole = text.split(" ").filter(Boolean).join(" ");
  const holds = (width) => {
    const lines = wrap(text, width);
    return lines.length <= 2 && lines.join(" ") === whole;
  };
  let width = words;
  while (measure(text) > words && width - 4 > 0 && holds(width - 4)) width -= 4;
  const lines = wrap(text, width, 2);
  return {
    lines,
    width: Math.ceil(Math.max(...lines.map((entry) => measure(entry)))) + frame + beside,
    height: tall + Math.max(lines.length * LINE, labels.length ? BUTTON_HEIGHT : 0),
    stacked: false,
  };
}
