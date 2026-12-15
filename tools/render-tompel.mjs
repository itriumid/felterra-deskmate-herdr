// Draws Tompel's frames for Deskmate for Herdr from the Deskmate app's own drawing code
// (src/lib/art/tompel.ts in https://github.com/itriumid/felterra-deskmate), read from a checkout
// next to this one, or the path given as the first argument:
//
//   node tools/render-tompel.mjs [path/to/felterra-deskmate]
//
// So there is one Tompel: change him in the app, then run this and commit the frames. Each frame
// is his 76 x 76 art pixels (the canvas minus the empty margin left of him), drawn 4 screen
// pixels to one of his, so Herdr can show him at any whole or three-quarter scale and stay sharp.
// Every pose also comes mirrored (`-r`), facing the other way, for walking.

import { mkdirSync, writeFileSync, readdirSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { deflateSync } from "node:zlib";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const source = resolve(process.argv[2] ?? resolve(here, "../../felterra-deskmate"));
const output = resolve(here, "../mods/deskmate/img/tompel");
const { draw, RESTING, WIDTH, HEIGHT, COLORS } = await import(
  pathToFileURL(resolve(source, "src/lib/art/tompel.ts")).href
);

const SCALE = 4;
const CROP = { x: 20, y: 4, width: 76, height: 76 };

// Every pose Deskmate for Herdr uses, named for what he's doing.
const POSES = {
  rest: {},
  blink: { eyes: "half" },
  happy: { eyes: "happy", mouth: "open", tail: 0.5 },
  alert: { look: [1, -1], ears: "twitch", mouth: "open", tail: -0.8 },
  sleep: { eyes: "closed", head: 3, ears: "flat", tail: 0.6 },
  "stomp-left": { leftPaw: "up", rightPaw: "down", head: 1 },
  "stomp-right": { leftPaw: "down", rightPaw: "up", head: 1 },
  "look-left": { look: [-1, 0], tail: -0.5 },
  "look-right": { look: [1, 0], tail: 0.5 },
  "look-down": { look: [0, 1], head: 1 },
  wash: { leftPaw: "face", eyes: "closed", mouth: "tongue" },
  yawn: { eyes: "closed", mouth: "open", ears: "flat", head: 1 },
  swat: { rightPaw: "up", ears: "flat", look: [1, -1], mouth: "open" },
  grumpy: { ears: "flat", eyes: "half", tail: -1 },
  knead: { leftPaw: "lift", eyes: "happy", tail: 0.3 },
  // Petting: each a pair of frames he moves between.
  "knead-right": { rightPaw: "lift", eyes: "happy", tail: -0.3 },
  purr: { eyes: "closed", head: 1, tail: 0.8 },
  "purr-sway": { eyes: "closed", head: 1, tail: -0.2 },
  headbutt: { eyes: "happy", head: 2, look: [-1, 0], tail: 0.6 },
  blep: { eyes: "happy", mouth: "tongue", tail: 0.6 },
  "high-five": { rightPaw: "up", eyes: "happy", mouth: "open", tail: 0.8 },
  // Idle antics.
  stretch: { leftPaw: "down", rightPaw: "down", head: 3, eyes: "closed", mouth: "open" },
  "lick-paw": { rightPaw: "face", mouth: "tongue", eyes: "half", look: [1, 0] },
  "bird-left": { look: [-1, -1], ears: "twitch", tail: -1 },
  "bird-right": { look: [1, -1], tail: 1 },
  "tail-left": { look: [1, 1], tail: 1 },
  "tail-right": { look: [1, 1], tail: -1, ears: "twitch" },
  doze: { eyes: "half", head: 2 },
  "doze-off": { eyes: "closed", head: 3 },
  // Knitting while agents work: paws taking turns with the needles, eyes on the work.
  "knit-left": { leftPaw: "lift", look: [0, 1], head: 1, tail: 0.4 },
  "knit-right": { rightPaw: "lift", look: [0, 1], head: 1, tail: -0.4 },
};

/**
 * Things he holds, painted over a pose after it's drawn, in his own colors and in the crop's
 * pixels (0 to 75 across and down). Knitting: two needles crossing in front of his chest, held in
 * whichever paw is up; a red swatch, dotted white like his collar, hanging from them; and a ball
 * of yarn at his feet, its strand pulled tighter as each stitch is worked.
 */
const NEEDLE = COLORS.black[0];
const KNOB = COLORS.accent[1];
const YARN = COLORS.red;
const KNIT = {
  // [from, to] for each needle: the end in his paw, then its tip. The raised paw's needle is up.
  left: {
    needles: [
      [
        [24, 59],
        [37, 49],
      ],
      [
        [35, 62],
        [24, 53],
      ],
    ],
    sag: 3,
  },
  right: {
    needles: [
      [
        [24, 62],
        [35, 53],
      ],
      [
        [35, 59],
        [22, 49],
      ],
    ],
    sag: 1,
  },
};
function knitting(side) {
  return (put) => {
    const { needles, sag } = KNIT[side];
    // The strand, from the ball over the ground to the swatch, sagging when it's slack.
    for (let step = 0; step <= 20; step++) {
      const along = step / 20;
      const x = Math.round(8 + (27 - 8) * along);
      const y = Math.round(67 + (65 - 67) * along + sag * 4 * along * (1 - along));
      put(x, y, YARN[2]);
    }
    // The ball, with a strand wound round it and a highlight.
    for (let y = -4; y <= 4; y++) {
      for (let x = -4; x <= 4; x++) {
        const distance = x * x + y * y;
        if (distance > 18) continue;
        const edge = distance > 12;
        const wound = (x + y + 8) % 3 === 0;
        put(
          7 + x,
          70 + y,
          edge ? COLORS.outline : wound ? YARN[0] : x + y < -2 ? YARN[2] : YARN[1],
        );
      }
    }
    // The swatch: rows of red under the needles, a light row and white dots like his collar.
    for (let y = 61; y <= 66; y++) {
      for (let x = 26; x <= 33; x++) {
        const side = x === 26 || x === 33 || y === 66;
        put(
          x,
          y,
          side ? YARN[0] : y === 62 ? YARN[2] : (x + y) % 3 === 0 ? COLORS.white[2] : YARN[1],
        );
      }
    }
    // The needles, each with a knob on its end, over everything.
    for (const [[x0, y0], [x1, y1]] of needles) {
      const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
      for (let step = 0; step <= steps; step++) {
        put(
          Math.round(x0 + ((x1 - x0) * step) / steps),
          Math.round(y0 + ((y1 - y0) * step) / steps),
          NEEDLE,
        );
      }
      put(x0, y0, KNOB);
    }
  };
}
const PROPS = { "knit-left": knitting("left"), "knit-right": knitting("right") };

/** The pose drawn, with its props painted on. */
function art(name) {
  const pixels = draw({ ...RESTING, ...POSES[name] });
  PROPS[name]?.((x, y, [red, green, blue]) => {
    if (x < 0 || y < 0 || x >= CROP.width || y >= CROP.height) return;
    pixels.set([red, green, blue, 255], ((CROP.y + y) * WIDTH + CROP.x + x) * 4);
  });
  return pixels;
}

function crc32(bytes) {
  let value,
    crc = 0xffffffff;
  for (const byte of bytes) {
    value = (crc ^ byte) & 0xff;
    for (let bit = 0; bit < 8; bit++) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
    crc = (crc >>> 8) ^ value;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function png(width, height, rgba) {
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const out = Buffer.alloc(12 + data.length);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(crc32(body), 8 + data.length);
    return out;
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 6, 0, 0, 0], 8); // 8-bit RGBA
  const rows = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++)
    Buffer.from(rgba.buffer, rgba.byteOffset + y * width * 4, width * 4).copy(
      rows,
      y * (width * 4 + 1) + 1,
    );
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(rows, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

/** His art pixels in the crop, each SCALE x SCALE, optionally mirrored. */
function frame(art, mirrored) {
  const [width, height] = [CROP.width * SCALE, CROP.height * SCALE];
  const out = new Uint8Array(width * height * 4);
  for (let y = 0; y < CROP.height; y++) {
    for (let x = 0; x < CROP.width; x++) {
      const from = ((CROP.y + y) * WIDTH + CROP.x + (mirrored ? CROP.width - 1 - x : x)) * 4;
      for (let dy = 0; dy < SCALE; dy++) {
        for (let dx = 0; dx < SCALE; dx++)
          out.set(art.subarray(from, from + 4), ((y * SCALE + dy) * width + x * SCALE + dx) * 4);
      }
    }
  }
  return png(width, height, out);
}

// Nothing may sit outside the crop, or he'd be cut off.
for (const name of Object.keys(POSES)) {
  const pixels = art(name);
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      const inside =
        x >= CROP.x && x < CROP.x + CROP.width && y >= CROP.y && y < CROP.y + CROP.height;
      if (!inside && pixels[(y * WIDTH + x) * 4 + 3])
        throw new Error(`pose ${name} draws outside the crop at ${x},${y}`);
    }
  }
}

mkdirSync(output, { recursive: true });
for (const file of readdirSync(output)) if (file.endsWith(".png")) rmSync(resolve(output, file));
for (const name of Object.keys(POSES)) {
  const pixels = art(name);
  writeFileSync(resolve(output, `${name}.png`), frame(pixels, false));
  writeFileSync(resolve(output, `${name}-r.png`), frame(pixels, true));
}
let commit = "unknown";
try {
  commit = execFileSync("git", ["-C", source, "rev-parse", "--short", "HEAD"], {
    encoding: "utf8",
  }).trim();
} catch {}
console.log(
  `wrote ${Object.keys(POSES).length * 2} frames to ${output} from felterra-deskmate ${commit}`,
);
