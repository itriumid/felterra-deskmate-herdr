// The games: their names, a line about each, and their window sizes. Kept apart from the
// drawing code so menus can list them without loading any game.

export const GAMES = {
  peat: {
    title: "Peat Patrol",
    blurb: "Find the smoldering peat. Dam the drains.",
    width: 316,
    height: 390,
  },
  fireflies: {
    title: "Firefly Catch",
    blurb: "Thirty seconds to catch what glows.",
    width: 420,
    height: 330,
  },
  hop: {
    title: "Rooftop Hop",
    blurb: "Between the bamboo poles at dusk.",
    width: 420,
    height: 380,
  },
  market: {
    title: "Market Day",
    blurb: "Trade cards one up or one down.",
    width: 610,
    height: 500,
  },
  harvest: {
    title: "Harvest Watch",
    blurb: "Type the words. Shoo the pests.",
    width: 520,
    height: 420,
  },
  machine: {
    title: "The Elder's Machine",
    blurb: "Pinball around the Great Tiger.",
    width: 360,
    height: 560,
  },
};

/** The overlay that opens a game in its own window. */
export const gameWindow = (game) => ({
  mod: "deskmate",
  props: { role: "game", game },
  kind: "window",
  key: `deskmate-game-${game}`,
  frame: "none",
  width: GAMES[game].width,
  height: GAMES[game].height,
});
