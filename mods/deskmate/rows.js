// Which row of a list the keyboard moves to. Nothing here touches the screen, so tests can run it
// directly (tests/rows.test.mjs).

/**
 * The row `step` places (1 or -1) from `current` in `rows`, going round at the ends. From no row,
 * or one that has gone, it's the first or the last. Null when there are none.
 */
export function neighbor(rows, current, step) {
  if (!rows.length) return null;
  const position = rows.indexOf(current);
  if (position < 0) return step > 0 ? rows[0] : rows.at(-1);
  return rows[(position + step + rows.length) % rows.length];
}
