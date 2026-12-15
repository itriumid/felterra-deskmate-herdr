// Harvest Watch's rules, apart from its drawing so plain Node can test them: pests cross the rice
// terraces toward the village granary, each carrying a word, and typing the word shoos the pest
// away. Nothing here imports Herdr or gpui-kit.
//
// A field is plain data: { width, height } in pixels, the pests on it, the sacks of rice left in
// the granary, the score and the typing tally. Time comes in as milliseconds, so a test can step
// it exactly.

/** The granary's right wall: a pest whose nose reaches it takes a sack. */
export const GRANARY_X = 84;
export const SACKS = 3;
/** How long a wave's name shows before its first pest. */
export const WAVE_PAUSE = 1600;

// Each kind: its words, its pace (px per ms, before the wave's speed-up), how many pixels a correct
// letter pushes it back, how many points a letter is worth, and the wave it first comes in.
export const KINDS = {
  crow: {
    speed: 0.05,
    push: 0,
    points: 10,
    from: 1,
    // prettier-ignore
    words: [
      "rice", "rain", "mud", "hoe", "seed", "reed", "sun", "wind", "leaf", "root", "crab", "frog",
      "duck", "path", "hill", "well", "palm", "corn", "bean", "kite", "bell", "rope", "sack", "hut",
      "pond", "moss", "dew", "fern", "mist", "eel", "peat", "yam", "goat", "nest", "ox", "tea",
    ],
  },
  monkey: {
    speed: 0.034,
    push: 0,
    points: 15,
    from: 2,
    // prettier-ignore
    words: [
      "bamboo", "lantern", "terrace", "harvest", "village", "sickle", "buffalo", "granary",
      "basket", "paddy", "sprout", "thatch", "mango", "banana", "gecko", "firefly", "market",
      "ladder", "bucket", "river", "smoke", "hammock", "pepper", "ginger", "onion", "drum",
      "valley", "orchid", "kettle", "umbrella", "yarn", "noodle", "cricket", "jasmine",
    ],
  },
  boar: {
    speed: 0.014,
    push: 7,
    points: 20,
    from: 3,
    // prettier-ignore
    words: [
      "scarecrow", "waterwheel", "riverbank", "rainstorm", "threshing", "footbridge", "cornfield",
      "seedlings", "sugarcane", "woodsmoke", "moonlight", "lanternlight", "rooftops", "kingfisher",
      "dragonfly", "evergreen", "hillside", "underbrush",
    ],
  },
};

/** How a wave goes: its pests, in order, how far apart they come, and how fast they move. */
export function wave(number) {
  const kinds = [];
  const count = 4 + number * 2;
  for (let index = 0; index < count; index++) {
    if (number >= KINDS.boar.from && index === Math.floor(count / 2)) kinds.push("boar");
    else if (number >= KINDS.monkey.from && index % 3 === 2) kinds.push("monkey");
    else kinds.push("crow");
  }
  return {
    number,
    kinds,
    every: Math.max(700, 2300 - number * 220),
    speedUp: 1 + (number - 1) * 0.09,
  };
}

/** A new field, ready for wave 1. */
export function newField(width, height, random = Math.random) {
  return {
    width,
    height,
    random,
    pests: [],
    sacks: SACKS,
    score: 0,
    correct: 0,
    misses: 0,
    shooed: 0,
    target: null,
    wave: wave(1),
    spawned: 0,
    spawnIn: WAVE_PAUSE,
    clock: 0,
    over: false,
    nextId: 1,
  };
}

/** The share of letters typed right, 0 to 1; 1 before any. */
export const accuracy = (field) =>
  field.correct + field.misses ? field.correct / (field.correct + field.misses) : 1;

/**
 * A word for a new pest of `kind` whose first letter no pest on the field starts with, so the
 * first letter typed always says which pest it means. Null when every word's letter is taken.
 */
export function pickWord(field, kind) {
  const taken = new Set(field.pests.filter((pest) => !pest.leaving).map((pest) => pest.word[0]));
  const free = KINDS[kind].words.filter((word) => !taken.has(word[0]));
  if (!free.length) return null;
  return free[Math.floor(field.random() * free.length)];
}

/** The lowest a pest's top may start: room below for the tallest drawing and a monkey's swing. */
export const FLOOR_ROOM = 64;

/**
 * Where a pest of `kind` walks or flies, as the top of its drawing: crows over the upper
 * terraces, the rest lower down, high enough that a zigzagging monkey stays on the field.
 */
function laneFor(field, kind) {
  const top = kind === "crow" ? 40 : field.height * 0.45;
  const bottom = kind === "crow" ? field.height * 0.45 : field.height - FLOOR_ROOM;
  return top + field.random() * Math.max(0, bottom - top);
}

/** Puts the next pest of the wave on the field, at its right edge. False if no word was free. */
export function spawn(field) {
  const kind = field.wave.kinds[field.spawned];
  const word = pickWord(field, kind);
  if (!word) return false;
  field.pests.push({
    id: field.nextId++,
    kind,
    word,
    typed: 0,
    x: field.width + 10,
    y: laneFor(field, kind),
    lane: 0,
    born: field.clock,
    leaving: null, // "shooed" or "stole", once it's on its way out
    leftAt: 0,
  });
  field.spawned++;
  return true;
}

/** The pest the next letter goes to: the one being typed, else the nearest that starts with it. */
export function aim(field, letter) {
  const current = field.pests.find((pest) => pest.id === field.target && !pest.leaving);
  if (current) return current;
  const candidates = field.pests
    .filter((pest) => !pest.leaving && pest.word[0] === letter)
    .sort((first, second) => first.x - second.x);
  return candidates[0] ?? null;
}

/**
 * One letter typed. Returns what it did: "hit" (the right next letter), "shooed" (the last one),
 * "miss" (wrong, or no pest starts with it) or "ignored" (the game isn't on).
 */
export function type(field, letter) {
  if (field.over) return "ignored";
  const pest = aim(field, letter);
  if (!pest || pest.word[pest.typed] !== letter) {
    field.misses++;
    return "miss";
  }
  field.target = pest.id;
  pest.typed++;
  field.correct++;
  field.score += KINDS[pest.kind].points;
  pest.x = Math.min(field.width + 10, pest.x + KINDS[pest.kind].push);
  if (pest.typed < pest.word.length) return "hit";
  pest.leaving = "shooed";
  pest.leftAt = field.clock;
  field.target = null;
  field.shooed++;
  // A whole word earns a bonus for its length, so long words are worth the trouble.
  field.score += pest.word.length * 5;
  return "shooed";
}

/** Lets go of the pest being typed, so its word starts over. */
export function release(field) {
  const pest = field.pests.find((candidate) => candidate.id === field.target);
  if (pest) pest.typed = 0;
  field.target = null;
}

/** How long a pest on its way out stays on screen. */
export const LEAVING = 900;

/**
 * Moves time on by `elapsed` ms: pests come in, walk toward the granary, and leave; a pest that
 * reaches it takes a sack; the wave ends when its last pest is gone, and the next begins.
 * Returns the events that happened, for sound or a face: "stole", "wave", "over".
 */
export function step(field, elapsed) {
  const events = [];
  if (field.over) return events;
  field.clock += elapsed;
  const { speedUp } = field.wave;
  for (const pest of field.pests) {
    if (pest.leaving === "shooed") {
      pest.x += 0.25 * elapsed;
      if (pest.kind === "crow") pest.y -= 0.12 * elapsed;
      continue;
    }
    if (pest.leaving === "stole") {
      pest.x += 0.12 * elapsed;
      continue;
    }
    pest.x -= KINDS[pest.kind].speed * speedUp * elapsed;
    // Monkeys zigzag between lanes; crows bob as they fly.
    const age = field.clock - pest.born;
    if (pest.kind === "monkey") pest.lane = Math.sin(age / 420) * 22;
    else if (pest.kind === "crow") pest.lane = Math.sin(age / 180) * 4;
    if (pest.x <= GRANARY_X) {
      pest.leaving = "stole";
      pest.leftAt = field.clock;
      if (field.target === pest.id) field.target = null;
      field.sacks--;
      events.push("stole");
    }
  }
  field.pests = field.pests.filter((pest) => !pest.leaving || field.clock - pest.leftAt < LEAVING);
  if (field.sacks <= 0) {
    field.over = true;
    events.push("over");
    return events;
  }
  if (field.spawned < field.wave.kinds.length) {
    field.spawnIn -= elapsed;
    if (field.spawnIn <= 0) field.spawnIn = spawn(field) ? field.wave.every : 250;
  } else if (!field.pests.some((pest) => !pest.leaving)) {
    field.wave = wave(field.wave.number + 1);
    field.spawned = 0;
    field.spawnIn = WAVE_PAUSE;
    events.push("wave");
  }
  return events;
}

/** The lowercase letter a key press types, or null for anything else. */
export function letterOf(event) {
  const modifiers = event?.modifiers ?? {};
  if (modifiers.control || modifiers.platform || modifiers.alt || modifiers.function) return null;
  const character = (event?.key_char ?? event?.key ?? "").toLowerCase();
  return /^[a-z]$/.test(character) ? character : null;
}
