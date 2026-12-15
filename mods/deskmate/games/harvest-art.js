// Harvest Watch's pests, drawn in cells, each facing left, the way they come in. Every drawing
// has two frames, swapped as the pest moves. A character is a color: "." is empty.
//
// Kept apart from the game so the drawings can be looked at without it.

export const COLORS = {
  // The crow: near black with a blue sheen, a yellow beak and a pale eye.
  crow: { "#": "#2b2a33", s: "#4a4d66", y: "#e8b04a", e: "#f2efe6" },
  // The monkey: brown, with a tan face and belly and a dark eye.
  monkey: { "#": "#7a5232", f: "#d9b38c", k: "#2b1d14", t: "#5c3c24" },
  // The boar: dark brown, bristly back, pale tusks and a dark eye.
  boar: { "#": "#4b3a30", b: "#2e241e", w: "#efe6d2", k: "#1a1412", n: "#8a6a58" },
};

// prettier-ignore
export const DRAWINGS = {
  crow: [
    [
      "......s.......",
      ".....sss......",
      "....sssss.....",
      "..##sssss.....",
      "ye############",
      "..##########..",
      "....######....",
      ".....y..y.....",
      "..............",
    ],
    [
      "..............",
      "..............",
      "..............",
      "..##..........",
      "ye############",
      "..##sssss###..",
      "....sssss#....",
      ".....sss......",
      "......s.......",
    ],
  ],
  monkey: [
    [
      "...###......",
      "..#####.....",
      ".#fkf##.....",
      ".#fff##..tt.",
      "..fff###.t.t",
      "...#####...t",
      "...#ff###..t",
      "...#ff####t.",
      "...######...",
      "...#....#...",
      "..##....##..",
    ],
    [
      "...###......",
      "..#####.....",
      ".#fkf##.....",
      ".#fff##.tt..",
      "..fff###t..t",
      "...#####...t",
      "...#ff###.t.",
      "...#ff####..",
      "...######...",
      "....#..#....",
      "...##..##...",
    ],
  ],
  boar: [
    [
      "....b....bbbbbb...",
      "...bb..bb######b..",
      "...b#bb#########b.",
      "..#k#############b",
      ".##############.b.",
      "n###############..",
      "nw#############...",
      ".w.###########....",
      "...##.##..##.##...",
      "...##.##..##.##...",
    ],
    [
      "....b....bbbbbb...",
      "...bb..bb######b..",
      "...b#bb#########b.",
      "..#k#############.",
      ".##############.bb",
      "n###############..",
      "nw#############...",
      ".w.###########....",
      "....##.####.##....",
      "....##.##.##.##...",
    ],
  ],
};

/** A drawing's cells as [column, row, color], mirrored when `facingRight`. */
export function cellsOf(kind, frame, facingRight = false) {
  const rows = DRAWINGS[kind][frame];
  const width = rows[0].length;
  const cells = [];
  rows.forEach((row, y) =>
    [...row].forEach((character, x) => {
      if (character === ".") return;
      cells.push([facingRight ? width - 1 - x : x, y, COLORS[kind][character]]);
    }),
  );
  return cells;
}

/** A drawing's size in cells. */
export const sizeOf = (kind) => ({
  columns: DRAWINGS[kind][0][0].length,
  rows: DRAWINGS[kind][0].length,
});
