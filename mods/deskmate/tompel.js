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
 * A move: one frame, or two he goes back and forth between every `period` ms, for `ms` in all.
 * The idle antics, while nothing needs him:
 */
export const ANTICS = {
  wash: { frames: ["wash", "lick-paw"], period: 900, ms: 2600 },
  yawn: { frames: ["yawn"], ms: 1800 },
  "look-left": { frames: ["look-left"], ms: 1600 },
  "look-right": { frames: ["look-right"], ms: 1600 },
  "look-down": { frames: ["look-down"], ms: 1400 },
  knead: { frames: ["knead", "knead-right"], period: 520, ms: 2400 },
  stretch: { frames: ["stretch", "yawn"], period: 1800, ms: 2400 },
  bird: { frames: ["bird-left", "bird-right"], period: 1400, ms: 2800 },
  "tail-chase": { frames: ["tail-left", "tail-right"], period: 600, ms: 2400 },
  doze: { frames: ["doze", "doze-off"], period: 2200, ms: 4400 },
};

/** And what he does when he's petted, a different one each time: */
export const PETS = {
  knead: { frames: ["knead", "knead-right"], period: 420, ms: 2400 },
  purr: { frames: ["purr", "purr-sway"], period: 900, ms: 2600 },
  headbutt: { frames: ["headbutt", "happy"], period: 600, ms: 2000 },
  blep: { frames: ["blep"], ms: 2000 },
  "high-five": { frames: ["high-five", "happy"], period: 700, ms: 1800 },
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
export const key = (a) => `${a.address}:${a.status}:${a.since ?? 0}`;

/**
 * The agents with `since` always set. An older core can leave it null for a remote agent; then
 * the time Deskmate first saw that state stands in, so waits still add up and a later episode
 * of the same state gets a key of its own. `seen` (address → { status, at }) is kept by the
 * caller between looks.
 */
export function withSince(agents, seen, now) {
  const live = new Set();
  const out = agents.map((a) => {
    live.add(a.address);
    const before = seen.get(a.address);
    if (!before || before.status !== a.status) seen.set(a.address, { status: a.status, at: now });
    return a.since == null ? { ...a, since: seen.get(a.address).at } : a;
  });
  for (const address of seen.keys()) if (!live.has(address)) seen.delete(address);
  return out;
}

/**
 * @param {object} s
 * @param {Array} s.agents     agents() from Herdr
 * @param {Array} s.spaces     spaces() from Herdr
 * @param {boolean} s.quiet    do not disturb
 * @param {object} s.options   the layout's options (balloons, escalate, ...)
 * @param {number} s.now       epoch milliseconds
 * @param {string[]} s.dismissed  keys the person waved away
 * @returns {{ spot: string, pose: string, agent: object|null, level: number, balloon: boolean, pace: number }}
 *   spot: a space id, or "corner"; pace: ms per stitch while he knits as agents work, 0 when he isn't.
 */
export function decide({ agents, spaces, quiet, options, now, dismissed = [] }) {
  const shown = spaces.find((s) => s.active)?.id ?? spaces[0]?.id ?? "corner";
  const away = agents.filter((a) => !a.focused && !dismissed.includes(key(a)));
  const speaks = options.balloons !== "never";

  if (quiet)
    return { spot: "corner", pose: "sleep", agent: null, level: 0, balloon: false, pace: 0 };

  const blocked = away
    .filter((a) => a.status === "blocked")
    .sort((a, b) => (a.since ?? now) - (b.since ?? now));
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
    .filter((a) => a.status === "done")
    .sort((a, b) => (b.since ?? 0) - (a.since ?? 0));
  if (done.length)
    return {
      spot: done[0].space,
      pose: "happy",
      agent: done[0],
      level: 0,
      balloon: speaks,
      pace: 0,
    };

  const working = agents.filter((a) => a.status === "working").length;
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

/** What changed between two agent lists that's worth a line in Tompel's notes. */
export function changes(before, after) {
  const was = new Map(before.map((a) => [a.address, a.status]));
  const out = [];
  for (const a of after) {
    const old = was.get(a.address);
    if (old === a.status) continue;
    const who = `${a.program?.name ?? a.app ?? "An agent"} in ${a.space_name}`;
    if (a.status === "blocked") out.push({ text: `${who} needed you.`, kind: "blocked", agent: a });
    else if (a.status === "done") out.push({ text: `${who} finished.`, kind: "done", agent: a });
    else if (a.status === "working" && old !== undefined)
      out.push({ text: `${who} got to work.`, kind: "working", agent: a });
  }
  const now = new Set(after.map((a) => a.address));
  for (const a of before)
    if (!now.has(a.address))
      out.push({
        text: `${a.program?.name ?? "An agent"} in ${a.space_name} left.`,
        kind: "info",
        agent: a,
      });
  return out;
}

/** What Tompel says in his balloon about an agent. */
export function line(agent, level = 0) {
  const who = agent.program?.name ?? agent.app ?? "Your agent";
  const where =
    agent.tab_name && agent.tab_name !== String(agent.tab_index)
      ? `${agent.space_name} › ${agent.tab_name}`
      : agent.space_name;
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
