// Makes Tompel's sounds (mods/deskmate/sounds/*.mp3) from nothing but arithmetic: no recordings,
// so there's no one else's cat in them. Run it with ffmpeg (built with libmp3lame) on the path:
//
//   node tools/build-sounds.mjs
//
// A voice is a stack of harmonics on a gliding pitch, shaped by formants, the resonances of a
// mouth: closed for "m", wide for "ee", rounded for "ow". They're kept short and quiet.

import { mkdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const output = resolve(dirname(fileURLToPath(import.meta.url)), "../mods/deskmate/sounds");
const RATE = 44100;

/** The value at `t` on a path of [time, value] points, eased between them. */
function along(points, t) {
  const next = points.findIndex(([time]) => time >= t);
  if (next === 0) return points[0][1];
  if (next < 0) return points.at(-1)[1];
  const [[from, before], [to, after]] = [points[next - 1], points[next]];
  const share = (t - from) / (to - from);
  return before + (after - before) * share * share * (3 - 2 * share);
}

/** How much a resonance at `center` Hz lets through at `frequency`. */
const formant = (frequency, center, width) => 1 / (1 + ((frequency - center) / width) ** 2);

/**
 * A voiced sound: `pitch`, the two `formants` and `loudness` are paths over its `length` in seconds,
 * and `roll` is how many times a second it trills, if it does.
 */
function voice({ length, pitch, formants, loudness, roll = 0 }) {
  const samples = new Float64Array(Math.round(length * RATE));
  let phase = 0;
  for (let index = 0; index < samples.length; index++) {
    const t = index / RATE;
    const frequency = along(pitch, t) * (1 + 0.012 * Math.sin(2 * Math.PI * 6.5 * t));
    phase += (2 * Math.PI * frequency) / RATE;
    const [first, second] = formants.map((path) => along(path, t));
    let value = 0;
    for (let harmonic = 1; harmonic * frequency < 7000; harmonic++) {
      const at = harmonic * frequency;
      const gain =
        (formant(at, first, 170) + 0.7 * formant(at, second, 260) + 0.12 * formant(at, 3100, 600)) /
        harmonic ** 0.6;
      value += gain * Math.sin(harmonic * phase);
    }
    const trill = roll ? 0.35 + 0.65 * (0.5 - 0.5 * Math.cos(2 * Math.PI * roll * t)) : 1;
    samples[index] = value * along(loudness, t) * trill;
  }
  return samples;
}

/** A purr: breath, low and soft, broken 26 times a second, in and then out. */
function purr({ length }) {
  const samples = new Float64Array(Math.round(length * RATE));
  let seed = 1;
  const noise = () => ((seed = (seed * 48271) % 2147483647) / 2147483647) * 2 - 1;
  let [low, lower] = [0, 0];
  for (let index = 0; index < samples.length; index++) {
    const t = index / RATE;
    const breath = t < length / 2 ? 24 : 27;
    low += 0.09 * (noise() - low);
    lower += 0.09 * (low - lower);
    const beat = Math.max(0, Math.sin(2 * Math.PI * breath * t)) ** 3;
    const hum = 0.05 * Math.sin(2 * Math.PI * breath * 6 * t);
    const swell = Math.abs(Math.sin((2 * Math.PI * t) / length)) ** 0.6;
    samples[index] = (lower * 1.6 + hum) * beat * swell;
  }
  return samples;
}

/** Each sound, and how loud its loudest moment is (dB below full). */
const SOUNDS = {
  // Waiting: "mee-ow", up and then falling away.
  meow: {
    peak: -13,
    samples: voice({
      length: 0.68,
      pitch: [
        [0, 430],
        [0.16, 640],
        [0.34, 610],
        [0.68, 370],
      ],
      formants: [
        [
          [0, 320],
          [0.14, 620],
          [0.32, 900],
          [0.68, 480],
        ],
        [
          [0, 1100],
          [0.16, 2300],
          [0.36, 1500],
          [0.68, 850],
        ],
      ],
      loudness: [
        [0, 0],
        [0.05, 0.35],
        [0.18, 1],
        [0.42, 0.8],
        [0.68, 0],
      ],
    }),
  },
  // Good news: a trill that goes up at the end, "prrt?".
  chirp: {
    peak: -14,
    samples: voice({
      length: 0.34,
      pitch: [
        [0, 520],
        [0.18, 600],
        [0.34, 960],
      ],
      formants: [
        [
          [0, 480],
          [0.34, 760],
        ],
        [
          [0, 1300],
          [0.34, 2100],
        ],
      ],
      loudness: [
        [0, 0],
        [0.04, 0.8],
        [0.24, 1],
        [0.34, 0],
      ],
      roll: 30,
    }),
  },
  // Petted.
  purr: { peak: -11, samples: purr({ length: 1.8 }) },
};

mkdirSync(output, { recursive: true });
for (const [name, { samples, peak }] of Object.entries(SOUNDS)) {
  const loudest = samples.reduce((most, value) => Math.max(most, Math.abs(value)), 0);
  const gain = (10 ** (peak / 20) * 32767) / loudest;
  const bytes = Buffer.alloc(samples.length * 2);
  samples.forEach((value, index) => bytes.writeInt16LE(Math.round(value * gain), index * 2));
  const options = ["-hide_banner", "-loglevel", "error", "-y"];
  const input = ["-f", "s16le", "-ar", String(RATE), "-ac", "1", "-i", "-"];
  const encoding = ["-codec:a", "libmp3lame", "-q:a", "4", "-bitexact"];
  const file = resolve(output, `${name}.mp3`);
  const result = spawnSync("ffmpeg", [...options, ...input, ...encoding, file], {
    input: bytes,
    encoding: "utf8",
  });
  if (result.error || result.status !== 0)
    throw new Error(`ffmpeg couldn't write ${name}.mp3: ${result.error ?? result.stderr}`);
}
console.log(`wrote ${Object.keys(SOUNDS).length} sounds to ${output}`);
