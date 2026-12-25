// Tompel's bodies the Deskmate app doesn't draw: the app only ever has him sitting, and on the dock
// he also walks, stretches and curls up to sleep. His head, ruff and collar are the app's own
// drawing (src/lib/art/tompel.ts), pasted onto a body made here the way the app makes his: shapes
// for the masses, fur where their edges break into tufts, light from the top left, and an outline
// worked out from where the parts meet.
//
// Every body faces left, as he does, on a canvas 100 x 76 of his pixels, wider than the 76 x 76 he
// sits in, with the ground along its bottom edge. Each is also drawn at half the size, for the
// small Tompel: the same shapes, sampled every other pixel and outlined afresh.

export const WIDE = { width: 100, height: 76 };

const ellipse = (centerX, centerY, radiusX, radiusY) => (x, y) =>
  ((x + 0.5 - centerX) / radiusX) ** 2 + ((y + 0.5 - centerY) / radiusY) ** 2 <= 1;

/** A steady number from 0 to 1 for each whole `seed`, so tufts differ but never flicker. */
function hash(seed) {
  const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return value - Math.floor(value);
}

/** An ellipse whose edge breaks into `count` soft scallops of fur, `depth` of the radius deep. */
const fluffy = (centerX, centerY, radiusX, radiusY, count, depth) => (x, y) => {
  const [dx, dy] = [(x + 0.5 - centerX) / radiusX, (y + 0.5 - centerY) / radiusY];
  const turn = ((Math.atan2(dy, dx) / (2 * Math.PI) + 1) % 1) * count;
  const length = 0.8 + 0.2 * hash(Math.floor(turn) + count * 7);
  const across = 2 * (turn % 1) - 1;
  return Math.hypot(dx, dy) <= 1 - depth + depth * length * Math.sqrt(1 - across * across);
};

/** A limb: a straight line `radius` thick at one end and `endRadius` at the other. */
const limb =
  ([startX, startY], [endX, endY], radius, endRadius = radius) =>
  (x, y) => {
    const [dx, dy] = [endX - startX, endY - startY];
    const [px, py] = [x + 0.5 - startX, y + 0.5 - startY];
    const along = Math.max(0, Math.min(1, (px * dx + py * dy) / (dx * dx + dy * dy || 1)));
    const thick = radius + (endRadius - radius) * along;
    return Math.hypot(px - along * dx, py - along * dy) <= thick;
  };

const either =
  (...masks) =>
  (x, y) =>
    masks.some((mask) => mask(x, y));

/** Light from the top left on a rounded form: 0 shadow, 1 base, 2 light. */
const roundShade =
  (centerX, centerY, radiusX, radiusY, bias = 0.05) =>
  (x, y) => {
    const normalX = (x + 0.5 - centerX) / radiusX;
    const normalY = (y + 0.5 - centerY) / radiusY;
    const normalZ = Math.sqrt(Math.max(0, 1 - normalX * normalX - normalY * normalY));
    const light = -0.5 * normalX - 0.62 * normalY + 0.6 * normalZ + bias;
    // Broken up a little where light meets base, so it reads as fur.
    const clump = (Math.floor(x / 2) + Math.floor(y / 2) * 3) % 5 === 0 ? 0.1 : 0;
    return light + clump > 0.78 ? 2 : light < 0.22 ? 0 : 1;
  };

/** A curved tail through four points: a plume, thin at his body and full toward its tip. */
function plume(points, full, thin = 2.5) {
  const steps = 60;
  const path = Array.from({ length: steps + 1 }, (_, step) => {
    const t = step / steps;
    const u = 1 - t;
    const at = (axis) =>
      u ** 3 * points[0][axis] +
      3 * u * u * t * points[1][axis] +
      3 * u * t * t * points[2][axis] +
      t ** 3 * points[3][axis];
    const radius = thin + (full - thin) * Math.sin((Math.PI / 2) * Math.min(1, t / 0.7)) ** 2;
    return { x: at(0), y: at(1), t, radius: t > 0.9 ? radius * (1 - (t - 0.9) * 2.5) : radius };
  });
  const nearest = (x, y) => {
    let [best, distance] = [path[0], Infinity];
    for (const point of path) {
      const away = Math.hypot(x + 0.5 - point.x, y + 0.5 - point.y);
      if (away < distance) [best, distance] = [point, away];
    }
    return { point: best, distance };
  };
  return {
    mask: (x, y) => {
      const { point, distance } = nearest(x, y);
      // Tufts swept toward the tip, alternating from side to side.
      const side = x + 0.5 > point.x ? 0.5 : 0;
      return distance <= point.radius * (0.82 + 0.22 * ((point.t * 8 + side) % 1) ** 1.6);
    },
    shade: (x, y) => {
      const { point, distance } = nearest(x, y);
      const [dx, dy] = [x + 0.5 - point.x, y + 0.5 - point.y];
      const outward = distance > 0.01 ? (-0.55 * dx - 0.8 * dy) / distance : 0;
      const share = distance / point.radius;
      if (outward > 0.35 && share > 0.4) return 2;
      if (outward < -0.45 && share > 0.5) return 0;
      return Math.abs(share - 0.25) < 0.14 && (point.t * 8) % 1 < 0.6 && point.t > 0.15 ? 2 : 1;
    },
  };
}

/**
 * A leg in two parts from hip to ground, white from `sock` down (a share of its lower part), with a
 * paw at its end pointing left.
 */
function leg(hip, knee, foot, { thick = 5, sock = 0, far = false } = {}) {
  const paw = ellipse(foot[0] - 1.5, foot[1] - 2.4, 4.6, 2.7);
  const mask = either(
    limb(hip, knee, thick, thick * 0.72),
    limb(knee, foot, thick * 0.72, 2.8),
    paw,
  );
  const sockTop = knee[1] + (foot[1] - knee[1]) * sock;
  return {
    mask,
    paint: (colors) => (x, y) => {
      const white = y >= sockTop || paw(x, y);
      const lit = far ? 0 : x + 0.5 < (hip[0] + foot[0]) / 2 ? 2 : 1;
      if (white) return colors.white[far ? 0 : paw(x, y) && y > foot[1] - 2 ? 1 : lit];
      return colors.black[far ? 0 : lit === 2 ? 1 : lit];
    },
  };
}

/** The parts of each body, back to front. "head" is where the app's drawing of his head goes. */
const BODIES = {
  // Trotting: front and hind legs swing together in diagonal pairs. `reach` runs from 1 (one pair
  // forward) through 0 (all four under him) to -1 (the other pair forward).
  walk: (colors, { reach }) => {
    const lift = reach === 0 ? 1 : 0;
    const top = 42 - lift;
    const tail = plume(
      [
        [80, top + 8],
        [92, top + 8],
        [90, top - 14],
        [94, top - 32],
      ],
      6.5,
    );
    const ground = 76;
    const front = (side) => {
      const swing = 9 * reach * side;
      const up = reach === 0 && side > 0 ? 4 : 0;
      return leg(
        [37 + (side > 0 ? 0 : 4), top + 14],
        [36 + (side > 0 ? 0 : 4) - swing * 0.35, top + 23],
        [35 + (side > 0 ? 0 : 4) - swing, ground - up],
        { thick: 5, far: side < 0 },
      );
    };
    const hind = (side) => {
      const swing = 9 * reach * -side;
      const up = reach === 0 && side < 0 ? 4 : 0;
      return leg(
        [73 + (side > 0 ? 0 : 4), top + 12],
        [75 + (side > 0 ? 0 : 4) - swing * 0.3, top + 23],
        [75 + (side > 0 ? 0 : 4) - swing, ground - up],
        { thick: 7.5, sock: 0.35, far: side < 0 },
      );
    };
    const trunk = either(
      fluffy(43, top + 12, 14, 11, 12, 0.1),
      fluffy(72, top + 11, 14, 11.5, 12, 0.1),
      limb([44, top + 11], [72, top + 11], 10.5),
    );
    const shade = roundShade(58, top + 12, 30, 13);
    const far = [front(-1), hind(-1)];
    const near = [front(1), hind(1)];
    return [
      { name: "tail", mask: tail.mask, paint: (x, y) => colors.black[tail.shade(x, y)] },
      ...far.map((part) => ({ name: "far leg", mask: part.mask, paint: part.paint(colors) })),
      {
        name: "body",
        mask: trunk,
        // Black over his back and side, white along his belly, and the white streak on his flank.
        paint: (x, y) => {
          const belly = y > top + 17.5 + 2 * Math.sin(x / 5) && x < 66;
          const streak = x > 56 && x < 68 && Math.abs(y - (top + 6 + (x - 56) * 0.5)) < 0.9;
          return (belly || streak ? colors.white : colors.black)[streak ? 1 : shade(x, y)];
        },
      },
      ...near.map((part) => ({ name: "near leg", mask: part.mask, paint: part.paint(colors) })),
      { name: "head", at: [-20, -6 - lift], pose: { look: [-1, 0] } },
    ];
  },
  // Front paws out along the ground, chest down, rump in the air: a cat's first act on waking.
  stretch: (colors) => {
    const tail = plume(
      [
        [82, 42],
        [94, 40],
        [86, 22],
        [95, 8],
      ],
      6,
    );
    const paws = [
      { from: [40, 64], to: [6, 74.5], far: true },
      { from: [40, 66], to: [12, 75], far: false },
    ];
    const hind = [
      leg([76, 48], [80, 62], [79, 76], { thick: 8, sock: 0.35, far: true }),
      leg([71, 48], [74, 62], [72, 76], { thick: 9, sock: 0.35 }),
    ];
    const trunk = either(limb([40, 61], [72, 46], 10, 13), fluffy(73, 45, 14.5, 12.5, 12, 0.1));
    const shade = roundShade(60, 50, 32, 18);
    const arm = ({ from, to, far }) => ({
      name: far ? "far leg" : "near leg",
      mask: either(limb(from, to, 4, 3), ellipse(to[0] - 1, to[1] - 1.6, 4.8, 2.8)),
      paint: (x, y) => colors.white[far ? 0 : y > to[1] - 1 ? 1 : 2],
    });
    return [
      { name: "tail", mask: tail.mask, paint: (x, y) => colors.black[tail.shade(x, y)] },
      { name: "far leg", mask: hind[0].mask, paint: hind[0].paint(colors) },
      arm(paws[0]),
      {
        name: "body",
        mask: trunk,
        paint: (x, y) => {
          const belly = y > 72 - (x - 40) * 0.42 && x < 68;
          const streak = x > 60 && x < 72 && Math.abs(y - (40 + (x - 60) * 0.5)) < 0.9;
          return (belly || streak ? colors.white : colors.black)[streak ? 1 : shade(x, y)];
        },
      },
      { name: "near leg", mask: hind[1].mask, paint: hind[1].paint(colors) },
      arm(paws[1]),
      {
        name: "head",
        at: [-16, 20],
        pose: { eyes: "closed", mouth: "open", ears: "flat" },
        only: ["ears", "head"],
      },
    ];
  },
  // Curled up: a round of black fur, his tail wrapped round in front, and his chin on it.
  sleep: (colors, { breath }) => {
    const rise = breath;
    const back = fluffy(58, 56 - rise, 37, 22 + rise, 20, 0.09);
    const shade = roundShade(58, 54 - rise, 38, 24);
    const haunch = fluffy(76, 62, 17, 13, 12, 0.1);
    const haunchShade = roundShade(76, 62, 17, 13);
    const tail = plume(
      [
        [93, 60],
        [92, 77],
        [66, 73],
        [36, 71],
      ],
      6,
    );
    return [
      {
        name: "body",
        mask: (x, y) => back(x, y) && y < 76,
        paint: (x, y) => {
          const streak = x > 50 && x < 66 && Math.abs(y - (38 - rise + (x - 50) * 0.35)) < 0.9;
          return streak ? colors.white[1] : colors.black[shade(x, y)];
        },
      },
      {
        name: "haunch",
        mask: (x, y) => haunch(x, y) && y < 76,
        paint: (x, y) => colors.black[haunchShade(x, y)],
      },
      {
        name: "tail",
        mask: (x, y) => tail.mask(x, y) && y < 76,
        paint: (x, y) => colors.black[tail.shade(x, y)],
      },
      {
        name: "head",
        at: [-16, 24],
        pose: { eyes: "closed", ears: "flat" },
        only: ["ears", "head"],
      },
    ];
  },
};

/** The poses drawn here: which body, and how it's set. */
export const WIDE_POSES = {
  "walk-out": ["walk", { reach: 1 }],
  "walk-under": ["walk", { reach: 0 }],
  "walk-in": ["walk", { reach: -1 }],
  stretch: ["stretch", {}],
  sleep: ["sleep", { breath: 0 }],
  "sleep-breath": ["sleep", { breath: 1 }],
};

/** The app's drawing of his head (and whatever else `only` names), alone. */
function headOf(app, pose, only, small) {
  const whole = app.draw({ ...app.RESTING, ...pose }, only);
  const alpha = (x, y) => whole[(y * app.WIDTH + x) * 4 + 3];
  if (!small)
    return (x, y) =>
      alpha(x, y) ? whole.subarray((y * app.WIDTH + x) * 4, (y * app.WIDTH + x) * 4 + 3) : null;
  // The small Tompel only comes whole, so his head is what lies where the big one's does. His tail
  // is swung out of the way first.
  const little = app.drawSmall({ ...app.RESTING, ...pose, tail: 1 });
  return (x, y) => {
    const at = (y * app.SMALL_WIDTH + x) * 4;
    const inside = [0, 1].some((dy) => [0, 1].some((dx) => alpha(2 * x + dx, 2 * y + dy)));
    return inside && little[at + 3] ? little.subarray(at, at + 3) : null;
  };
}

/**
 * Draws one of WIDE_POSES: RGBA, `WIDE` pixels, or half that each way when `small`. `app` is the
 * Deskmate app's drawing module.
 */
export function drawWide(app, name, small = false) {
  const colors = app.COLORS;
  const [body, settings] = WIDE_POSES[name];
  const parts = BODIES[body](colors, settings);
  const share = small ? 2 : 1;
  const [width, height] = [WIDE.width / share, WIDE.height / share];
  const sample = (at) => (small ? at * 2 + 0.5 : at);
  const owner = new Int16Array(width * height).fill(-1);
  const color = new Array(width * height).fill(null);
  parts.forEach((part, index) => {
    if (part.name === "head") return;
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) {
        if (!part.mask(sample(x), sample(y))) continue;
        owner[y * width + x] = index;
        color[y * width + x] = part.paint(sample(x), sample(y));
      }
  });
  const out = new Uint8ClampedArray(width * height * 4);
  const set = (x, y, painted) => {
    if (x >= 0 && y >= 0 && x < width && y < height)
      out.set([...painted, 255], (y * width + x) * 4);
  };
  const is = (list, painted) => list.includes(painted);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const mine = owner[y * width + x];
      if (mine < 0) continue;
      const own = color[y * width + x];
      // The outline goes where this part meets nothing, or a part behind it; black fur over black
      // fur is edged only in its own shadow.
      let edge = null;
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const [nextX, nextY] = [x + dx, y + dy];
        const outside = nextX < 0 || nextY < 0 || nextX >= width || nextY >= height;
        const other = outside ? -1 : owner[nextY * width + nextX];
        if (other >= mine) continue;
        const behind = other < 0 ? null : color[nextY * width + nextX];
        const soft =
          (is(colors.black, own) && is(colors.black, behind)) ||
          (is(colors.white, own) && is(colors.white, behind));
        if (!soft) edge = colors.outline;
        else edge ??= is(colors.black, own) ? colors.outline : colors.white[0];
      }
      set(x, y, edge ?? own);
    }
  const head = parts.find((part) => part.name === "head");
  const only = head.only ?? ["ruff", "collar", "bell", "ears", "head"];
  const pixel = headOf(app, head.pose, only, small);
  const [headWidth, headHeight] = small
    ? [app.SMALL_WIDTH, app.SMALL_HEIGHT]
    : [app.WIDTH, app.HEIGHT];
  for (let y = 0; y < headHeight; y++)
    for (let x = 0; x < headWidth; x++) {
      const painted = pixel(x, y);
      if (painted)
        set(x + Math.round(head.at[0] / share), y + Math.round(head.at[1] / share), painted);
    }
  return { pixels: out, width, height };
}
