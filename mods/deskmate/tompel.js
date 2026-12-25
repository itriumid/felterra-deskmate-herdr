// What Tompel does from moment to moment, worked out from the agents, the time and the
// person's settings only. Nothing here touches the screen, so tests can run it directly
// (tests/tompel.test.mjs). The dock draws whatever `decide` returns.
//
// The rules, in order:
//   1. Do not disturb: he curls up in the corner. Everything still goes in his notes.
//   2. An agent is blocked (needs you): he goes to its space's tile. The longer it waits, the
//      louder he gets, if the person allows it: alert, then grumpy (2 minutes), then swatting
//      at the tile (10 minutes).
//   3. An agent finished while you weren't looking: he goes to its tile, pleased.
//   4. Agents are working: he sits by the space you're in and knits while they work, faster the
//      more are busy.
//   5. Agents are open but idle: he sits by your space; idle antics, if allowed.
//   6. Nothing runs: he naps.
// He never does anything to your work on his own. Every action is one the person chose.

export const MEOW_AFTER = 2 * 60 * 1000;
export const SWAT_AFTER = 10 * 60 * 1000;

/**
 * A move: one frame, or two he goes back and forth between every `period` ms, for `duration` ms in all.
 * The idle antics, while nothing needs him:
 */
export const ANTICS = {
  wash: { frames: ["wash", "lick-paw"], period: 900, duration: 2600 },
  yawn: { frames: ["yawn"], duration: 1800 },
  "look-left": { frames: ["look-left"], duration: 1600 },
  "look-right": { frames: ["look-right"], duration: 1600 },
  "look-down": { frames: ["look-down"], duration: 1400 },
  knead: { frames: ["knead", "knead-right"], period: 520, duration: 2400 },
  stretch: { frames: ["stretch", "yawn"], period: 1800, duration: 2400 },
  bird: { frames: ["bird-left", "bird-right"], period: 1400, duration: 2800 },
  "tail-chase": { frames: ["tail-left", "tail-right"], period: 600, duration: 2400 },
  doze: { frames: ["doze", "doze-off"], period: 2200, duration: 4400 },
};

/** How he walks: one step after the other, each `STEP` ms. */
export const WALK = ["walk-out", "walk-under", "walk-in", "walk-under"];
export const STEP = 110;
/** Curled up asleep, he breathes: this pair, every `BREATH` ms. */
export const SLEEP = ["sleep", "sleep-breath"];
export const BREATH = 3600;

/**
 * His pixels across a drawing: 76 sitting, 100 where he needs the room (walking, stretching,
 * asleep). Either way he's 76 tall, on the ground.
 */
export const ART = 76;
const WIDE_ART = 100;
const WIDE = new Set([...WALK, ...SLEEP, "stretch"]);
export const artWidth = (pose) => (WIDE.has(pose) ? WIDE_ART : ART);

/**
 * His sounds, in sounds/<name>.mp3: a meow when an agent has waited long enough, a chirp when the
 * focus timer rings, and a purr when he's petted.
 */
export const SOUNDS = ["meow", "chirp", "purr"];

/** And what he does when he's petted, a different one each time: */
export const PETS = {
  knead: { frames: ["knead", "knead-right"], period: 420, duration: 2400 },
  purr: { frames: ["purr", "purr-sway"], period: 900, duration: 2600 },
  headbutt: { frames: ["headbutt", "happy"], period: 600, duration: 2000 },
  blep: { frames: ["blep"], duration: 2000 },
  "high-five": { frames: ["high-five", "happy"], period: 700, duration: 1800 },
};

/**
 * One of `moves`' names, never `last` (so a move doesn't come twice running) unless it's the only
 * one. `random` is Math.random, or a stand-in for tests.
 */
export function pick(moves, last, random = Math.random) {
  const names = Object.keys(moves);
  const fresh = names.length > 1 ? names.filter((name) => name !== last) : names;
  return fresh[Math.min(fresh.length - 1, Math.floor(random() * fresh.length))];
}

/** A key that names one state of one agent, so dismissing it lasts until the state changes. */
export const key = (agent) => `${agent.address}:${agent.status}:${agent.since ?? 0}`;

/**
 * The agents with `since` always set. An older core can leave it null for a remote agent; then
 * the time Deskmate first saw that state stands in, so waits still add up and a later episode
 * of the same state gets a key of its own. `seen` (address → { status, at }) is kept by the
 * caller between looks.
 */
export function withSince(agents, seen, now) {
  const live = new Set();
  const out = agents.map((agent) => {
    live.add(agent.address);
    const before = seen.get(agent.address);
    if (!before || before.status !== agent.status)
      seen.set(agent.address, { status: agent.status, at: now });
    return agent.since == null ? { ...agent, since: seen.get(agent.address).at } : agent;
  });
  for (const address of seen.keys()) if (!live.has(address)) seen.delete(address);
  return out;
}

/**
 * @param {object} situation
 * @param {Array} situation.agents     agents() from Herdr
 * @param {Array} situation.spaces     spaces() from Herdr
 * @param {boolean} situation.quiet    do not disturb
 * @param {object} situation.options   the layout's options (balloons, escalate, ...)
 * @param {number} situation.now       epoch milliseconds
 * @param {string[]} situation.dismissed  keys the person waved away
 * @returns {{ spot: string, pose: string, agent: object|null, level: number, balloon: boolean, pace: number }}
 *   spot: a space id, or "corner"; pace: ms per stitch while he knits as agents work, 0 when he isn't.
 */
export function decide({ agents, spaces, quiet, options, now, dismissed = [] }) {
  const shown = spaces.find((space) => space.active)?.id ?? spaces[0]?.id ?? "corner";
  const away = agents.filter((agent) => !agent.focused && !dismissed.includes(key(agent)));
  const speaks = options.balloons !== "never";

  if (quiet)
    return { spot: "corner", pose: "sleep", agent: null, level: 0, balloon: false, pace: 0 };

  const blocked = away
    .filter((agent) => agent.status === "blocked")
    .sort((first, second) => (first.since ?? now) - (second.since ?? now));
  if (blocked.length) {
    const agent = blocked[0];
    const waited = now - (agent.since ?? now);
    const level = !options.escalate ? 0 : waited >= SWAT_AFTER ? 2 : waited >= MEOW_AFTER ? 1 : 0;
    return {
      spot: agent.space,
      pose: ["alert", "grumpy", "swat"][level],
      agent,
      level,
      balloon: speaks,
      pace: 0,
    };
  }

  const done = away
    .filter((agent) => agent.status === "done")
    .sort((first, second) => (second.since ?? 0) - (first.since ?? 0));
  if (done.length)
    return {
      spot: done[0].space,
      pose: "happy",
      agent: done[0],
      level: 0,
      balloon: speaks,
      pace: 0,
    };

  const working = agents.filter((agent) => agent.status === "working").length;
  if (working) {
    // One agent: a calm 900 ms a stitch; each more, 110 ms quicker, down to 350.
    return {
      spot: shown,
      pose: "knit",
      agent: null,
      level: 0,
      balloon: false,
      pace: Math.max(350, 900 - 110 * (working - 1)),
    };
  }
  if (agents.length)
    return { spot: shown, pose: "rest", agent: null, level: 0, balloon: false, pace: 0 };
  return { spot: shown, pose: "sleep", agent: null, level: 0, balloon: false, pace: 0 };
}

/** What he's doing, in words, for someone who can't see him. */
export function doing(state) {
  if (state.agent) return `Tompel: ${line(state.agent, state.level)}`;
  if (state.pose === "knit") return "Tompel, knitting while agents work";
  return state.pose === "sleep" ? "Tompel, asleep" : "Tompel, sitting by your space";
}

/** What changed between two agent lists that's worth a line in Tompel's notes. */
export function changes(before, after) {
  const was = new Map(before.map((agent) => [agent.address, agent.status]));
  const out = [];
  for (const agent of after) {
    const old = was.get(agent.address);
    if (old === agent.status) continue;
    const who = `${agent.program?.name ?? agent.app ?? "An agent"} in ${agent.space_name}`;
    if (agent.status === "blocked")
      out.push({ text: `${who} needed you.`, kind: "blocked", agent: agent });
    else if (agent.status === "done")
      out.push({ text: `${who} finished.`, kind: "done", agent: agent });
    else if (agent.status === "working" && old !== undefined)
      out.push({ text: `${who} got to work.`, kind: "working", agent: agent });
  }
  const now = new Set(after.map((agent) => agent.address));
  for (const agent of before)
    if (!now.has(agent.address))
      out.push({
        text: `${agent.program?.name ?? "An agent"} in ${agent.space_name} left.`,
        kind: "info",
        agent: agent,
      });
  return out;
}

/**
 * What Tompel says in his balloon about an agent. `shorten` cuts a long space or tab name, so
 * what he has to say about it isn't what gets cut.
 */
export function line(agent, level = 0, shorten = (name) => name) {
  const who = agent.program?.name ?? agent.app ?? "Your agent";
  const where =
    agent.tab_name && agent.tab_name !== String(agent.tab_index)
      ? `${shorten(agent.space_name)} › ${shorten(agent.tab_name)}`
      : shorten(agent.space_name);
  if (agent.status === "blocked") {
    return [
      `${who} in ${where} is waiting for you.`,
      `${who} in ${where} is still waiting. Tompel has opinions about this.`,
      `${who} in ${where} has waited ten minutes. Tompel is taking matters into his own paws.`,
    ][level];
  }
  return `${who} in ${where} finished.`;
}

/** "A", "A and B", "A, B and C". */
const listed = (names) =>
  names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;

/**
 * Whether to ask before closing a tab or space, and what to say. `running`: the programs still
 * running in it (not shells), by name; `confirm`: the layout's confirmations setting
 * ("processes", "always" or "never").
 * @returns {{ ask: boolean, title: string, text: string }}
 */
export function closing({ kind, name, running, confirm }) {
  const names = [...new Set(running)];
  const ask = confirm === "always" || (confirm === "processes" && names.length > 0);
  const text = names.length
    ? `${listed(names)} ${names.length === 1 ? "is" : "are"} still running in it. Closing ends ${names.length === 1 ? "it" : "them"}.`
    : kind === "space"
      ? "The space and its tabs go away."
      : "The tab goes away.";
  return { ask, title: `Close ${kind === "space" ? "the space" : "the tab"} ${name}?`, text };
}
