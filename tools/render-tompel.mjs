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
const { draw, RESTING, WIDTH, HEIGHT } = await import(
  pathToFileURL(resolve(source, "src/lib/art/tompel.ts")).href
);

const SCALE = 4;
const CROP = { x: 20, y: 4, w: 76, h: 76 };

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
  // Watching agents work: his eyes follow the work back and forth, tail swishing the other way.
  "watch-left": { look: [-1, 1], tail: 0.7, ears: "twitch" },
  "watch-right": { look: [1, 1], tail: -0.7 },
  wash: { leftPaw: "face", eyes: "closed", mouth: "tongue" },
  yawn: { eyes: "closed", mouth: "open", ears: "flat", head: 1 },
  swat: { rightPaw: "up", ears: "flat", look: [1, -1], mouth: "open" },
  grumpy: { ears: "flat", eyes: "half", tail: -1 },
  knead: { leftPaw: "lift", eyes: "happy", tail: 0.3 },
};

function crc32(bytes) {
  let c,
    crc = 0xffffffff;
  for (const b of bytes) {
    c = (crc ^ b) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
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
  const [w, h] = [CROP.w * SCALE, CROP.h * SCALE];
  const out = new Uint8Array(w * h * 4);
  for (let y = 0; y < CROP.h; y++) {
    for (let x = 0; x < CROP.w; x++) {
      const from = ((CROP.y + y) * WIDTH + CROP.x + (mirrored ? CROP.w - 1 - x : x)) * 4;
      for (let dy = 0; dy < SCALE; dy++) {
        for (let dx = 0; dx < SCALE; dx++)
          out.set(art.subarray(from, from + 4), ((y * SCALE + dy) * w + x * SCALE + dx) * 4);
      }
    }
  }
  return png(w, h, out);
}

// Nothing may sit outside the crop, or he'd be cut off.
for (const [name, pose] of Object.entries(POSES)) {
  const art = draw({ ...RESTING, ...pose });
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      const inside = x >= CROP.x && x < CROP.x + CROP.w && y >= CROP.y && y < CROP.y + CROP.h;
      if (!inside && art[(y * WIDTH + x) * 4 + 3])
        throw new Error(`pose ${name} draws outside the crop at ${x},${y}`);
    }
  }
}

mkdirSync(output, { recursive: true });
for (const f of readdirSync(output)) if (f.endsWith(".png")) rmSync(resolve(output, f));
for (const [name, pose] of Object.entries(POSES)) {
  const art = draw({ ...RESTING, ...pose });
  writeFileSync(resolve(output, `${name}.png`), frame(art, false));
  writeFileSync(resolve(output, `${name}-r.png`), frame(art, true));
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
