// How a pixel drawing is read. A drawing is rows of characters, one a cell, each standing for a
// color; "." is empty. Nothing here touches the screen, so tests can run it directly
// (tests/art.test.mjs), and kit.js's `sprite` puts one on it.

/** The light and dark switch: the sun in light mode, the moon in dark. */
// prettier-ignore
export const SUN = [
  "....#....",
  ".#.....#.",
  "...###...",
  "..#####..",
  "#.#####.#",
  "..#####..",
  "...###...",
  ".#.....#.",
  "....#....",
];
// prettier-ignore
export const MOON = [
  "...##....",
  "..##.....",
  ".###.....",
  ".###.....",
  ".####....",
  ".#####..#",
  "..######.",
  "...####..",
];

/**
 * A drawing as its runs of one color, [column, row, length, character], so a row of ten black
 * cells is one element to draw and not ten. `mirrored`: turned to face the other way.
 */
export function runsOf(rows, mirrored = false) {
  const runs = [];
  rows.forEach((row, y) => {
    const characters = mirrored ? [...row].reverse() : [...row];
    let start = 0;
    while (start < characters.length) {
      let end = start + 1;
      while (end < characters.length && characters[end] === characters[start]) end++;
      if (characters[start] !== ".") runs.push([start, y, end - start, characters[start]]);
      start = end;
    }
  });
  return runs;
}
