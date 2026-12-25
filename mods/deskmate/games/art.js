// The games' drawings, but for Harvest Watch's pests (harvest-art.js): rows of characters, one a
// cell (../art.js says how they're read), and the colors they stand for. All of it is Deskmate's
// own. Kept apart from the games so the drawings can be looked at, and tested, without playing.

/** A drawing given by its left half, the right half being its mirror image. */
const whole = (rows) => rows.map((row) => row + [...row].reverse().join(""));

/** Peat Patrol: a patch on fire. "#" is the flame, "i" the hole in its middle. */
// prettier-ignore
export const FLAME = [
  "...#...",
  "..##...",
  "..###.#",
  ".####.#",
  "##i####",
  "#ii#i##",
  "#iiiii#",
  ".##i##.",
];

/** Market Day's four suits, each in one color. */
// prettier-ignore
export const SUITS = {
  fish: [
    "........",
    "..###..#",
    ".#####.#",
    "#.######",
    "########",
    ".#####.#",
    "..###..#",
    "........",
  ],
  // A ball with a strand wound round it, and its loose end.
  yarn: [
    "..###...",
    ".#.##.#.",
    "##.#.##.",
    "#.#.###.",
    "##.#.##.",
    ".#.##...",
    "..###...",
    ".....###",
  ],
  bells: [
    "...##...",
    "..####..",
    ".##.###.",
    ".##.###.",
    ".######.",
    "########",
    "........",
    "...##...",
  ],
  paws: [
    "..#..#..",
    "..#..#..",
    "#......#",
    "#..##..#",
    "..####..",
    ".######.",
    ".######.",
    "..#..#..",
  ],
};

/** The cart the next card comes from. */
// prettier-ignore
export const CART = [
  "#...........",
  "##.########.",
  ".#.########.",
  ".#.########.",
  ".##########.",
  "..#########.",
  "...#.....#..",
  "..###...###.",
  "...#.....#..",
];

/** An awning over a market stall, 18 cells wide: "a" and "b" are its stripes. */
export const AWNING = [
  "aaabbbaaabbbaaabbb",
  "aaabbbaaabbbaaabbb",
  "aaabbbaaabbbaaabbb",
  ".a..b..a..b..a..b.",
];

/** A firefly from above: "w" wings, "#" body, "y" its lamp. */
// prettier-ignore
export const FIREFLY = [
  "..#.#..",
  "...#...",
  ".w###w.",
  "ww###ww",
  "ww#y#ww",
  ".w.y.w.",
  "...y...",
];
export const FIREFLY_COLORS = { "#": "#5c4638", w: "#b4b9d9", y: "#ffe27a" };

/** The night Firefly Catch is played in, whatever the theme: its sky from the top down. */
export const NIGHT = ["#161a2e", "#1a2037", "#1f2741", "#25304b", "#2c3a54"];
export const NIGHT_COLORS = {
  star: "#cdd3ee",
  moon: "#f3ecc8",
  hill: "#1b2a35",
  grass: "#12211f",
  blade: "#24403a",
};
/** Tufts of grass along the bottom, repeated across. */
// prettier-ignore
export const GRASS = [
  "..#.......#.........",
  "..#...#...#....#....",
  "#.##..#..##.#..#..#.",
  "#.##.##.###.#.##.##.",
  "####.##.######.#####",
  "####################",
];

/** Rooftop Hop: the sky at dusk, from the top down. */
export const DUSK = ["#3b2f4a", "#4a3554", "#5e3d5e", "#7a4864", "#9c5468", "#c46475", "#f58c9d"];
export const ROOF_COLORS = { "#": "#1b171c", r: "#2d2530", w: "#e8b04a", s: "#3d3240" };
/**
 * The village's houses against it, "r" thatch, "#" walls, "w" a lit window: a tall one whose ridge
 * ends in crossed poles, and a long low one.
 */
// prettier-ignore
export const HOUSES = [
  [
    ".........s....s.........",
    "..........s..s..........",
    "...........rr...........",
    "..........rrrr..........",
    ".........rrrrrr.........",
    "........rrrrrrrr........",
    ".......rrrrrrrrrr.......",
    ".....rrrrrrrrrrrrrr.....",
    "...rrrrrrrrrrrrrrrrrr...",
    ".rrrrrrrrrrrrrrrrrrrrrr.",
    "....################....",
    "....###ww####ww#####....",
    "....###ww####ww#####....",
    "....################....",
    "....################....",
  ],
  [
    "..............................",
    "..............................",
    "..............................",
    ".......s..............s.......",
    "........rrrrrrrrrrrrrr........",
    ".......rrrrrrrrrrrrrrrr.......",
    "......rrrrrrrrrrrrrrrrrr......",
    "....rrrrrrrrrrrrrrrrrrrrrr....",
    "..rrrrrrrrrrrrrrrrrrrrrrrrrr..",
    "rrrrrrrrrrrrrrrrrrrrrrrrrrrrrr",
    "...########################...",
    "...####ww########ww########...",
    "...####ww########ww########...",
    "...########################...",
    "...########################...",
  ],
];

/**
 * The Elder's Machine: the statue of the Great Tiger, who has looked surprised ever since he was
 * carved, and the lanterns either side. Hit, his eyes and mouth open wider and the lanterns light.
 */
// prettier-ignore
export const TIGER = whole([
  "..kkk.....",
  ".koook..kk",
  ".kopookkoo",
  ".kopoooook",
  "..koookook",
  "..kooookoo",
  ".kooowwwoo",
  ".kkowwwwwo",
  ".koowwkwwo",
  ".kkowwwwwo",
  ".koooowwoo",
  ".kkooooook",
  ".kooowwwkk",
  ".kkowwwwwk",
  "..koowwwkk",
  "..kkowwkpp",
  "...koowwkk",
  "....kkowww",
  "......kkkk",
]);
// prettier-ignore
export const TIGER_HIT = whole([
  "..kkk.....",
  ".koook..kk",
  ".kopookkoo",
  ".kopoooook",
  "..koookook",
  "..koowwwoo",
  ".koowwwwwo",
  ".kkowwwwwo",
  ".koowwkwwo",
  ".kkowwwwwo",
  ".koowwwwwo",
  ".kkoowwwok",
  ".kooowwwkk",
  ".kkowwwkkk",
  "..koowkppp",
  "..kkowkppp",
  "...koowkpp",
  "....kkowkk",
  "......kkkk",
]);
export const TIGER_COLORS = { k: "#2b1d1a", o: "#e2a04c", w: "#f7f0e0", p: "#c4525e" };
// prettier-ignore
export const LANTERN = whole([
  ".....k",
  "...kkk",
  "..krrr",
  ".krryr",
  ".kryrr",
  ".kryrr",
  ".kryrr",
  ".krryr",
  "..krrr",
  "...kkk",
  ".....t",
  ".....t",
]);
export const LANTERN_COLORS = { k: "#2b1d1a", r: "#b0322e", y: "#d6544a", t: "#e8b04a" };
export const LANTERN_LIT = { k: "#2b1d1a", r: "#f0793f", y: "#ffe27a", t: "#ffe27a" };

/** Rounded hills as rows of blocks: for each column across, how many blocks high it stands. */
export function hills(columns, waves) {
  return Array.from({ length: columns }, (_, column) =>
    Math.round(
      waves.reduce((sum, { height, length, shift }) => {
        const wave = 0.5 + 0.5 * Math.sin((2 * Math.PI * (column + shift)) / length);
        return sum + height * wave;
      }, 0),
    ),
  );
}
/** Those columns with equal neighbors joined: [column, how many, height]. */
export function joined(heights) {
  const out = [];
  heights.forEach((height, column) => {
    const last = out.at(-1);
    if (last && last[2] === height) last[1]++;
    else out.push([column, 1, height]);
  });
  return out;
}
