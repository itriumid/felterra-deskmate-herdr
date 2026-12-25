// Builds Itrium Pixel as a TrueType font, for Herdr's interface text.
//
// The glyphs come from the pixel-font repository (https://github.com/itriumid/pixel-font), read
// from a checkout next to this one, or the path given as the first argument:
//
//   node tools/build-font.mjs [path/to/pixel-font]
//
// Each ink pixel becomes a square 100 units wide, so the font is drawn at whole pixels when its
// size is a multiple of 11 (the line height): 11 px, 22 px, 33 px. Nothing here needs a package:
// the TrueType tables are written by hand, the same way the glyphs are drawn by hand.
//
// The result is committed (mods/deskmate/fonts/ItriumPixel.ttf), so installing Deskmate needs
// neither checkout. Run this again when Itrium Pixel changes, and commit both.

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const source = resolve(process.argv[2] ?? resolve(here, "../../pixel-font"));
const output = resolve(here, "../mods/deskmate/fonts/ItriumPixel.ttf");

const UNIT = 100;
const ASCENT = 7; // rows above the baseline
const LINE_HEIGHT = 11;
const SPACE_WIDTH = 3;
const LETTER_SPACING = 1;
const EM = LINE_HEIGHT * UNIT;
const ASCENDER = 9 * UNIT; // two pixels of room above the capitals
const DESCENDER = -2 * UNIT;

// ---- glyphs

/** Reads `GLYPHS` from pixel_font.gd: "character": "rows from the top, separated by spaces". */
function readGlyphs(fontScript) {
  const block = fontScript.slice(
    fontScript.indexOf("const GLYPHS := {"),
    fontScript.indexOf("\n}", fontScript.indexOf("const GLYPHS := {")),
  );
  const glyphs = new Map();
  for (const match of block.matchAll(/^\t"((?:\\.|[^"\\])+)": "([#. ]+)",?$/gm)) {
    const character = match[1].replace(/\\(.)/g, "$1");
    glyphs.set(character, match[2].split(" "));
  }
  return glyphs;
}

// Characters Deskmate shows that Itrium Pixel doesn't have yet: paths, branches, prompts, pull
// request numbers. Drawn in its style (capitals 7 rows, descenders 2 more). They belong in the
// pixel-font repository; once they're there, these give way to its versions.
const EXTRAS = {
  "~": "..... ..... ..... .#..# #.##. ..... .....",
  _: "..... ..... ..... ..... ..... ..... ..... ..... #####",
  "#": ".#.#. .#.#. ##### .#.#. ##### .#.#. .#.#.",
  "@": ".###. #...# #.### #.#.# #.### #.... .####",
  "&": ".##.. #..#. #.#.. .#... #.#.# #..#. .##.#",
  "*": "..... ..#.. #.#.# .###. #.#.# ..#.. .....",
  "[": "## #. #. #. #. #. ##",
  "]": "## .# .# .# .# .# ##",
  "{": "..# .#. .#. #.. .#. .#. ..#",
  "}": "#.. .#. .#. ..# .#. .#. #..",
  "|": "# # # # # # # # #",
  "\\": "#... #... .#.. ..#. ...# ...# ....",
  "^": "..#.. .#.#. #...# ..... ..... ..... .....",
  $: "..#.. .#### #.#.. .###. ..#.# ####. ..#..",
  "`": "#. .# .. .. .. .. ..",
  "…": "..... ..... ..... ..... ..... ..... #.#.#",
  // A solid square: rounded off at this size, a dot comes out the same shape as "+".
  "•": "... ... ### ### ### ... ...",
  "·": ". . . # . . .",
  "—": "...... ...... ...... ###### ...... ...... ......",
  "–": "..... ..... ..... ##### ..... ..... .....",
  "’": "# # . . . . .",
  "“": "#.# #.# ... ... ... ... ...",
  "”": "#.# #.# ... ... ... ... ...",
  "✓": "..... ....# ...#. #.#.. .#... ..... .....",
  "▲": "..... ..#.. .###. ##### ..... ..... .....",
  "▼": "..... ##### .###. ..#.. ..... ..... .....",
};

// ---- outlines

/** One rectangle per run of ink in a row, clockwise, in font units (y up from the baseline). */
function contours(rows) {
  const out = [];
  rows.forEach((row, rowIndex) => {
    const top = (ASCENT - rowIndex) * UNIT;
    const bottom = top - UNIT;
    let start = -1;
    for (let x = 0; x <= row.length; x++) {
      const ink = row[x] === "#";
      if (ink && start < 0) start = x;
      if (!ink && start >= 0) {
        const [left, right] = [start * UNIT, x * UNIT];
        out.push([
          [left, top],
          [right, top],
          [right, bottom],
          [left, bottom],
        ]);
        start = -1;
      }
    }
  });
  return out;
}

// ---- binary helpers

class Writer {
  constructor() {
    this.bytes = [];
  }
  u8(value) {
    this.bytes.push(value & 0xff);
    return this;
  }
  u16(value) {
    return this.u8(value >> 8).u8(value);
  }
  i16(value) {
    return this.u16(value < 0 ? value + 0x10000 : value);
  }
  u32(value) {
    return this.u16(Math.floor(value / 0x10000)).u16(value & 0xffff);
  }
  i64(value) {
    return this.u32(Math.floor(value / 2 ** 32)).u32(value % 2 ** 32);
  }
  tag(text) {
    for (const character of text) this.u8(character.charCodeAt(0));
    return this;
  }
  raw(bytes) {
    for (const value of bytes) this.u8(value);
    return this;
  }
  pad4() {
    while (this.bytes.length % 4) this.u8(0);
    return this;
  }
  get length() {
    return this.bytes.length;
  }
}

function checksum(bytes) {
  let sum = 0;
  for (let offset = 0; offset < bytes.length; offset += 4) {
    sum =
      (sum +
        ((bytes[offset] << 24) |
          (bytes[offset + 1] << 16) |
          (bytes[offset + 2] << 8) |
          bytes[offset + 3])) >>>
      0;
  }
  return sum;
}

// ---- tables

function buildFont(glyphs, version, when) {
  // Glyph order: .notdef, space, then by code point.
  const entries = [...glyphs.entries()].sort(
    (first, second) => first[0].codePointAt(0) - second[0].codePointAt(0),
  );
  const order = [
    { name: ".notdef", code: null, rows: ["###", "#.#", "#.#", "#.#", "#.#", "#.#", "###"] },
    { name: "space", code: 0x20, rows: null },
    ...entries.map(([character, rows]) => ({
      name: `u${character.codePointAt(0).toString(16).toUpperCase().padStart(4, "0")}`,
      code: character.codePointAt(0),
      rows,
    })),
  ];

  const glyf = new Writer();
  const offsets = [];
  const metrics = [];
  let [xMin, yMin, xMax, yMax] = [0, 0, 0, 0];
  let maxPoints = 0;
  let maxContours = 0;
  for (const glyph of order) {
    offsets.push(glyf.length);
    if (!glyph.rows) {
      metrics.push({ advance: (SPACE_WIDTH + LETTER_SPACING) * UNIT, lsb: 0 });
      continue;
    }
    const width = Math.max(...glyph.rows.map((row) => row.length));
    const shapes = contours(glyph.rows);
    metrics.push({ advance: (width + LETTER_SPACING) * UNIT, lsb: 0 });
    if (!shapes.length) continue;
    const points = shapes.flat();
    const xs = points.map((point) => point[0]);
    const ys = points.map((point) => point[1]);
    const box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    metrics[metrics.length - 1].lsb = box[0];
    [xMin, yMin, xMax, yMax] = [
      Math.min(xMin, box[0]),
      Math.min(yMin, box[1]),
      Math.max(xMax, box[2]),
      Math.max(yMax, box[3]),
    ];
    maxPoints = Math.max(maxPoints, points.length);
    maxContours = Math.max(maxContours, shapes.length);
    glyf.i16(shapes.length).i16(box[0]).i16(box[1]).i16(box[2]).i16(box[3]);
    let end = -1;
    for (const shape of shapes) glyf.u16((end += shape.length));
    glyf.u16(0); // no instructions
    for (let index = 0; index < points.length; index++) glyf.u8(0x01); // on curve, 16-bit deltas
    let previousX = 0;
    for (const [x] of points) {
      glyf.i16(x - previousX);
      previousX = x;
    }
    let previousY = 0;
    for (const [, y] of points) {
      glyf.i16(y - previousY);
      previousY = y;
    }
    glyf.pad4();
  }
  offsets.push(glyf.length);

  const loca = new Writer();
  for (const offset of offsets) loca.u32(offset);

  const hmtx = new Writer();
  for (const metric of metrics) hmtx.u16(metric.advance).i16(metric.lsb);

  const advanceMax = Math.max(...metrics.map((metric) => metric.advance));
  const hhea = new Writer()
    .u32(0x00010000)
    .i16(ASCENDER)
    .i16(DESCENDER)
    .i16(0)
    .u16(advanceMax)
    .i16(0)
    .i16(0)
    .i16(xMax)
    .i16(1)
    .i16(0)
    .i16(0)
    .i16(0)
    .i16(0)
    .i16(0)
    .i16(0)
    .i16(0)
    .u16(order.length);

  const maxp = new Writer()
    .u32(0x00010000)
    .u16(order.length)
    .u16(maxPoints)
    .u16(maxContours)
    .u16(0)
    .u16(0)
    .u16(2)
    .u16(0)
    .u16(0)
    .u16(0)
    .u16(0)
    .u16(0)
    .u16(0)
    .u16(1)
    .u16(0);

  const head = new Writer()
    .u32(0x00010000)
    .u32(Math.round(version * 0x10000))
    .u32(0) // checksum adjustment, set at the end
    .u32(0x5f0f3cf5)
    .u16(0b1011)
    .u16(EM)
    .i64(when)
    .i64(when) // seconds since 1904, from the pixel-font commit: rebuilds match
    .i16(xMin)
    .i16(yMin)
    .i16(xMax)
    .i16(yMax)
    .u16(0)
    .u16(8)
    .i16(2)
    .i16(1)
    .i16(0); // loca: long offsets

  // cmap: format 4, one segment per run of consecutive codes.
  const coded = order
    .map((glyph, index) => ({ code: glyph.code, id: index }))
    .filter((glyph) => glyph.code !== null && glyph.code <= 0xffff);
  const segments = [];
  for (const glyph of coded) {
    const last = segments[segments.length - 1];
    if (
      last &&
      glyph.code === last.end + 1 &&
      glyph.id === last.startId + (glyph.code - last.start)
    )
      last.end = glyph.code;
    else segments.push({ start: glyph.code, end: glyph.code, startId: glyph.id });
  }
  segments.push({ start: 0xffff, end: 0xffff, startId: 0 });
  const segX2 = segments.length * 2;
  const search = 2 * 2 ** Math.floor(Math.log2(segments.length));
  const sub = new Writer()
    .u16(4)
    .u16(16 + segments.length * 8)
    .u16(0)
    .u16(segX2)
    .u16(search)
    .u16(Math.log2(search / 2))
    .u16(segX2 - search);
  for (const segment of segments) sub.u16(segment.end);
  sub.u16(0);
  for (const segment of segments) sub.u16(segment.start);
  for (const segment of segments)
    sub.u16(segment.start === 0xffff ? 1 : (segment.startId - segment.start + 0x10000) & 0xffff);
  for (const _ of segments) sub.u16(0);
  const cmap = new Writer()
    .u16(0)
    .u16(2)
    .u16(0)
    .u16(3)
    .u32(20)
    .u16(3)
    .u16(1)
    .u32(20)
    .raw(sub.bytes);

  const advances = metrics.map((metric) => metric.advance);
  const os2 = new Writer()
    .u16(4)
    .i16(Math.round(advances.reduce((total, advance) => total + advance, 0) / advances.length))
    .u16(400)
    .u16(5)
    .u16(0)
    .i16(650)
    .i16(700)
    .i16(0)
    .i16(140)
    .i16(650)
    .i16(700)
    .i16(0)
    .i16(480)
    .i16(50)
    .i16(250)
    .i16(0) // sFamilyClass
    .raw([2, 0, 5, 9, 0, 0, 0, 0, 0, 0]) // PANOSE
    .u32(1)
    .u32(0)
    .u32(0)
    .u32(0) // Unicode ranges: Basic Latin
    .tag("ITRM")
    .u16(0x00c0) // regular, use typographic metrics
    .u16(Math.min(...coded.map((glyph) => glyph.code)))
    .u16(Math.min(0xffff, Math.max(...coded.map((glyph) => glyph.code))))
    .i16(ASCENDER)
    .i16(DESCENDER)
    .i16(0)
    .u16(ASCENDER)
    .u16(-DESCENDER)
    .u32(1)
    .u32(0)
    .i16(5 * UNIT)
    .i16(7 * UNIT)
    .u16(0)
    .u16(0x20)
    .u16(1);

  const names = [
    [
      0,
      'Copyright 2026 The Itrium Pixel Authors (https://github.com/itriumid/pixel-font), with Reserved Font Name "Itrium".',
    ],
    [1, "Itrium Pixel"],
    [2, "Regular"],
    [3, `Itrium Pixel Regular ${version.toFixed(3)}`],
    [4, "Itrium Pixel"],
    [5, `Version ${version.toFixed(3)}`],
    [6, "ItriumPixel-Regular"],
    [11, "https://github.com/itriumid/pixel-font"],
    [13, "This Font Software is licensed under the SIL Open Font License, Version 1.1."],
    [14, "https://openfontlicense.org"],
  ];
  const strings = names.map(([, text]) =>
    [...text].flatMap((character) => {
      const code = character.charCodeAt(0);
      return [code >> 8, code & 0xff];
    }),
  );
  const name = new Writer()
    .u16(0)
    .u16(names.length)
    .u16(6 + names.length * 12);
  let at = 0;
  names.forEach(([id], index) => {
    name.u16(3).u16(1).u16(0x409).u16(id).u16(strings[index].length).u16(at);
    at += strings[index].length;
  });
  for (const encoded of strings) name.raw(encoded);

  const post = new Writer()
    .u32(0x00030000)
    .u32(0)
    .i16(-UNIT)
    .i16(UNIT)
    .u32(0)
    .u32(0)
    .u32(0)
    .u32(0)
    .u32(0);

  const tables = { "OS/2": os2, cmap, glyf, head, hhea, hmtx, loca, maxp, name, post };
  const tags = Object.keys(tables).sort();
  const font = new Writer();
  const count = tags.length;
  const pow = 2 ** Math.floor(Math.log2(count));
  font
    .u32(0x00010000)
    .u16(count)
    .u16(pow * 16)
    .u16(Math.log2(pow))
    .u16(count * 16 - pow * 16);
  let offset = 12 + count * 16;
  const bodies = tags.map((tag) => {
    const bytes = [...tables[tag].bytes];
    const padded = [...bytes];
    while (padded.length % 4) padded.push(0);
    return { tag, bytes, padded };
  });
  for (const { tag, bytes, padded } of bodies) {
    font.tag(tag.padEnd(4, " ")).u32(checksum(padded)).u32(offset).u32(bytes.length);
    offset += padded.length;
  }
  let headAt = 0;
  for (const { tag, padded } of bodies) {
    if (tag === "head") headAt = font.length;
    font.raw(padded);
  }
  const adjust = (0xb1b0afba - checksum(font.bytes)) >>> 0;
  const bytes = Uint8Array.from(font.bytes);
  new DataView(bytes.buffer).setUint32(headAt + 8, adjust);
  return bytes;
}

// ---- run

const glyphs = readGlyphs(readFileSync(resolve(source, "pixel_font.gd"), "utf8"));
if (glyphs.size < 80)
  throw new Error(
    `only ${glyphs.size} glyphs read from ${source}: has pixel_font.gd changed shape?`,
  );
const added = [];
for (const [character, rows] of Object.entries(EXTRAS)) {
  if (!glyphs.has(character)) {
    glyphs.set(character, rows.split(" "));
    added.push(character);
  }
}
for (const [character, rows] of glyphs) {
  if (new Set(rows.map((row) => row.length)).size !== 1)
    throw new Error(`glyph ${JSON.stringify(character)} has rows of different widths`);
}
let commit = "unknown";
let when = 0;
try {
  [commit, when] = execFileSync("git", ["-C", source, "log", "-1", "--format=%h %ct"], {
    encoding: "utf8",
  })
    .trim()
    .split(" ");
} catch {}
const SINCE_1904 = 2082844800; // seconds from 1904-01-01 to 1970-01-01
mkdirSync(dirname(output), { recursive: true });
writeFileSync(output, buildFont(glyphs, 1.0, Number(when) + SINCE_1904));
// Each character's advance in pixels at 11 px, so the mod can lay text out to the pixel and know
// where everything is (Tompel walks to a tile's middle) without measuring the screen.
const advances = Object.fromEntries(
  [...glyphs].map(([character, rows]) => [character, rows[0].length + LETTER_SPACING]),
);
writeFileSync(
  resolve(dirname(output), "../metrics.js"),
  `// Written by tools/build-font.mjs from Itrium Pixel ${commit}. Do not edit.\n` +
    `export const LINE_HEIGHT = ${LINE_HEIGHT};\nexport const SPACE = ${SPACE_WIDTH + LETTER_SPACING};\n` +
    `export const ADVANCES = ${JSON.stringify(advances)};\n`,
);
console.log(
  `wrote ${output}: ${glyphs.size} glyphs from pixel-font ${commit}, ${added.length} extras (${added.join(" ")})`,
);
